import { icon } from "../icons";
import { chartFor } from "../chart";
import { localDate, newId, save, state, type Profile } from "../store";
import { loadingBar } from "../loading-bar";
import { button, card, choices, field, h, select, toast } from "../ui";

/** 옛 시각(12시) — 우리나라 시계로 30분 늦춘 구간의 가운데 시각을 계산에 쓴다. */
const SIJIN: [string, string][] = [
  ["unknown", "모름"],
  ["0", "자시 (밤 11:30~1:30)"], ["2", "축시 (새벽 1:30~3:30)"], ["4", "인시 (새벽 3:30~5:30)"],
  ["6", "묘시 (아침 5:30~7:30)"], ["8", "진시 (아침 7:30~9:30)"], ["10", "사시 (오전 9:30~11:30)"],
  ["12", "오시 (낮 11:30~1:30)"], ["14", "미시 (낮 1:30~3:30)"], ["16", "신시 (오후 3:30~5:30)"],
  ["18", "유시 (저녁 5:30~7:30)"], ["20", "술시 (밤 7:30~9:30)"], ["22", "해시 (밤 9:30~11:30)"],
  ["exact", "정확한 시각을 알아요"],
];
const CITIES = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "수원", "춘천", "강릉", "청주", "전주", "목포", "여수", "포항", "안동", "창원", "진주", "제주"];

const ANIMALS = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
const FIRST_YEAR = 1900;

const numbers = (from: number, to: number, unit: string): [string, string][] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => {
    const n = from <= to ? from + i : from - i;
    return [String(n), `${n}${unit}`];
  });

export function profileForm(existing: Profile | null, done: () => void, keepActive = false): HTMLElement {
  const p: Profile = existing
    ? { ...existing }
    : { id: newId(), name: "", calendar: "solar", leap: false, year: 1980, month: 1, day: 1, hour: null, minute: 0, gender: "여", city: "서울" };

  let timeMode = p.hour === null ? "unknown" : p.sijin !== false && p.minute === 0 && p.hour % 2 === 0 ? String(p.hour) : "exact";
  const pad = (n: number) => String(n).padStart(2, "0");
  const exact = h("input", { type: "time", value: p.hour === null ? "12:00" : `${pad(p.hour)}:${pad(p.minute)}` });
  const exactField = field("태어난 시각", exact);
  exactField.hidden = timeMode !== "exact";

  const leapBox = h("input", { type: "checkbox", checked: p.leap });
  const leapField = h("label", { class: "check" }, leapBox, "윤달에 태어났어요");
  leapField.hidden = p.calendar !== "lunar";

  const name = h("input", { type: "text", value: p.name, maxLength: 12, placeholder: "예: 순자", autocomplete: "off" });

  // 긴 목록에서 찾지 않고 숫자 네 자리를 바로 적는다.
  const year = h("input", { type: "text", inputMode: "numeric", maxLength: 4, value: String(p.year), placeholder: "예: 1948", autocomplete: "off" });
  const yearNote = h("p", { class: "note year-note" });
  yearNote.setAttribute("aria-live", "polite");
  /** 적은 값이 쓸 수 있는 해이면 그 숫자, 아니면 null */
  const typedYear = () => {
    const n = Number(year.value);
    return /^\d{4}$/.test(year.value) && n >= FIRST_YEAR && n <= new Date().getFullYear() ? n : null;
  };
  const describeYear = () => {
    const n = typedYear();
    if (n === null) {
      yearNote.textContent = year.value.length === 4 ? `${FIRST_YEAR}년부터 올해까지 적을 수 있어요.` : "네 자리 숫자로 적어 주세요. 예: 1948";
      return;
    }
    // 음력 생일과 양력 1월~2월 초는 입춘 전일 수 있어 띠를 말하지 않는다.
    const sure = p.calendar === "solar" && (p.month > 2 || (p.month === 2 && p.day >= 5));
    yearNote.textContent = `${n}년생 · 올해 만 ${new Date().getFullYear() - n}세가 되는 해${sure ? ` · ${ANIMALS[(n - 4) % 12]}띠` : ""}`;
  };
  year.onfocus = () => year.select();
  year.oninput = () => {
    year.value = year.value.replace(/\D/g, "");
    describeYear();
  };
  describeYear();
  const submit: HTMLButtonElement = button("저장하기", async () => {
    p.name = name.value.trim();
    if (!p.name) return toast("이름(또는 별명)을 적어 주세요.");
    const born = typedYear();
    if (born === null) {
      year.focus();
      return toast("태어난 해를 네 자리 숫자로 적어 주세요. 예: 1948");
    }
    p.year = born;
    p.leap = p.calendar === "lunar" && leapBox.checked;
    if (timeMode === "unknown") [p.hour, p.minute] = [null, 0];
    else if (timeMode === "exact") {
      if (!exact.value) return toast("태어난 시각을 넣어 주세요.");
      [p.hour, p.minute] = exact.value.split(":").map(Number);
    } else [p.hour, p.minute] = [Number(timeMode), 0];

    p.sijin = timeMode !== "unknown" && timeMode !== "exact";

    submit.disabled = true;
    submit.textContent = "계산하는 중…";
    const bar = loadingBar();
    if (bar) submit.after(bar);
    try {
      const { input } = await chartFor(p); // 없는 날짜는 여기서 걸러진다.
      if (input.solar.slice(0, 10) > localDate()) throw new Error("아직 오지 않은 날짜예요. 생일을 확인해 주세요.");
    } catch (error) {
      toast((error as Error).message);
      bar?.remove();
      submit.disabled = false;
      submit.textContent = "저장하기";
      return;
    }
    const at = state.profiles.findIndex((x) => x.id === p.id);
    const profiles = [...state.profiles];
    if (at >= 0) profiles[at] = p;
    else profiles.push(p);
    const activeId = keepActive && state.activeId ? state.activeId : p.id;
    if (!save({ ...state, profiles, activeId })) {
      bar?.remove();
      submit.disabled = false;
      submit.textContent = "저장하기";
      return;
    }
    state.profiles = profiles;
    state.activeId = activeId;
    done();
  }, "btn big");

  const identity = h("div", { class: "profile-step" },
    field("이름 또는 별명", name),
    h("p", { class: "label" }, "성별"),
    choices<Profile["gender"]>("성별", [["여", "여성"], ["남", "남성"]], p.gender, (v) => (p.gender = v)));
  const birthday = h("div", { class: "profile-step" },
    h("p", { class: "label" }, "생일은"),
    choices<Profile["calendar"]>("달력", [["solar", "양력"], ["lunar", "음력"]], p.calendar, (v) => {
      p.calendar = v;
      leapField.hidden = v !== "lunar";
      describeYear();
    }),
    leapField,
    field("태어난 해", year),
    yearNote,
    field("월", select(numbers(1, 12, "월"), String(p.month), (v) => { p.month = Number(v); describeYear(); })),
    field("일", select(numbers(1, 31, "일"), String(p.day), (v) => { p.day = Number(v); describeYear(); })));
  const optional = h("div", { class: "profile-step" },
    field("태어난 시간", select(SIJIN, timeMode, (v) => {
      timeMode = v;
      exactField.hidden = v !== "exact";
    })),
    exactField,
    field("태어난 곳", select([...new Set([...CITIES, p.city])].map((c) => [c, c]), p.city, (v) => (p.city = v))),
    h("p", { class: "note" }, "태어난 시간과 장소를 모르거나 나중에 넣어도 괜찮아요."),
    submit);

  const steps = [identity, birthday, optional];
  let at = 0;
  const stepNote = h("p", { class: "profile-progress-note", ariaLive: "polite" });
  const dots = h("div", { class: "profile-progress", ariaLabel: "입력 단계" },
    ...["누구인가요", "생년월일", "선택 정보"].map((label) => h("span", {}, label)));
  const back = button("이전", () => showStep(at - 1), "btn outline");
  const next = button("다음", () => {
    if (at === 0 && !name.value.trim()) {
      name.focus();
      return toast("이름(또는 별명)을 적어 주세요.");
    }
    if (at === 1 && typedYear() === null) {
      year.focus();
      return toast("태어난 해를 네 자리 숫자로 적어 주세요. 예: 1948");
    }
    showStep(at + 1);
  }, "btn");
  const stepActions = h("div", { class: "profile-step-actions" }, back, next);
  const showStep = (nextAt: number) => {
    at = Math.max(0, Math.min(steps.length - 1, nextAt));
    steps.forEach((step, index) => { step.hidden = index !== at; });
    [...dots.children].forEach((dot, index) => {
      dot.classList.toggle("current", index === at);
      dot.classList.toggle("done", index < at);
      if (index === at) dot.setAttribute("aria-current", "step");
      else dot.removeAttribute("aria-current");
    });
    stepNote.textContent = `${at + 1} / ${steps.length} · ${["기본 정보", "생년월일", "태어난 시간과 장소"][at]}`;
    next.textContent = at === 0 ? "다음: 생년월일" : "다음: 선택 정보";
    back.hidden = at === 0;
    next.hidden = at === steps.length - 1;
    stepActions.classList.toggle("last", at === steps.length - 1);
    stepActions.classList.toggle("first", at === 0);
    steps[at].querySelector<HTMLElement>("input, select, button")?.focus();
  };
  const all = h("div", { class: "profile-fields" }, ...steps);
  if (existing) steps.forEach((step) => { step.hidden = false; });
  else showStep(0);

  const form = card(existing ? "정보 고치기" : keepActive ? "가족을 알려주세요" : "나를 알려주세요",
    existing ? null : h("p", { class: "profile-intro" }, keepActive ? "가족의 정보를 차례로 적어 주세요." : "세 가지만 차례로 적으면 첫 운세를 준비해요."),
    existing ? null : h("div", { class: "profile-step-head" }, stepNote, dots),
    all,
    existing ? null : stepActions,
    h("p", { class: "note privacy-line" }, icon("lock"), " 입력한 정보는 이 휴대폰에만 저장되고 밖으로 보내지 않습니다."));
  form.classList.add("profile-form");
  return form;
}
