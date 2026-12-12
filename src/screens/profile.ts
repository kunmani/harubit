import { icon } from "../icons";
import { chartFor } from "../chart";
import { localDate, newId, save, state, type Profile } from "../store";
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

const numbers = (from: number, to: number, unit: string): [string, string][] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => {
    const n = from <= to ? from + i : from - i;
    return [String(n), `${n}${unit}`];
  });

export function profileForm(existing: Profile | null, done: () => void): HTMLElement {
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
  const submit: HTMLButtonElement = button("저장하기", async () => {
    p.name = name.value.trim();
    if (!p.name) return toast("이름(또는 별명)을 적어 주세요.");
    p.leap = p.calendar === "lunar" && leapBox.checked;
    if (timeMode === "unknown") [p.hour, p.minute] = [null, 0];
    else if (timeMode === "exact") {
      if (!exact.value) return toast("태어난 시각을 넣어 주세요.");
      [p.hour, p.minute] = exact.value.split(":").map(Number);
    } else [p.hour, p.minute] = [Number(timeMode), 0];

    p.sijin = timeMode !== "unknown" && timeMode !== "exact";

    submit.disabled = true;
    submit.textContent = "계산하는 중… (처음에는 조금 걸려요)";
    try {
      const { input } = await chartFor(p); // 없는 날짜는 여기서 걸러진다.
      if (input.solar.slice(0, 10) > localDate()) throw new Error("아직 오지 않은 날짜예요. 생일을 확인해 주세요.");
    } catch (error) {
      toast((error as Error).message);
      submit.disabled = false;
      submit.textContent = "저장하기";
      return;
    }
    const at = state.profiles.findIndex((x) => x.id === p.id);
    if (at >= 0) state.profiles[at] = p;
    else state.profiles.push(p);
    state.activeId = p.id;
    save();
    done();
  }, "btn big");

  return card(existing ? "정보 고치기" : "태어난 날을 알려주세요",
    field("이름 또는 별명", name),
    h("p", { class: "label" }, "성별"),
    choices<Profile["gender"]>("성별", [["여", "여성"], ["남", "남성"]], p.gender, (v) => (p.gender = v)),
    h("p", { class: "label" }, "생일은"),
    choices<Profile["calendar"]>("달력", [["solar", "양력"], ["lunar", "음력"]], p.calendar, (v) => {
      p.calendar = v;
      leapField.hidden = v !== "lunar";
    }),
    leapField,
    field("태어난 해", select(numbers(new Date().getFullYear(), Math.min(1920, p.year), "년"), String(p.year), (v) => (p.year = Number(v)))),
    field("월", select(numbers(1, 12, "월"), String(p.month), (v) => (p.month = Number(v)))),
    field("일", select(numbers(1, 31, "일"), String(p.day), (v) => (p.day = Number(v)))),
    field("태어난 시간", select(SIJIN, timeMode, (v) => {
      timeMode = v;
      exactField.hidden = v !== "exact";
    })),
    exactField,
    field("태어난 곳", select([...new Set([...CITIES, p.city])].map((c) => [c, c]), p.city, (v) => (p.city = v))),
    submit,
    h("p", { class: "note" }, icon("lock"), " 입력한 정보는 이 휴대폰에만 저장되고 밖으로 보내지 않습니다."));
}
