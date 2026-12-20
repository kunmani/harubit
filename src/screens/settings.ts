import { BACKUP_MAX_BYTES, exportBackup, importBackup } from "../backup";
import { leaveButton } from "../handoff";
import { icon, withIcon, type IconName } from "../icons";
import { kakaoApp } from "../kakao";
import { installBox } from "../install";
import { share, shareApp, smsApp } from "../share";
import { effectiveTextSize, save, state } from "../store";
import { openReminder } from "../reminder";
import { arrowButton, button, choices, FOCUS, h, segmented, sheet, speakButton, toast } from "../ui";
import { clearUsage, readUsage, usageReport } from "../usage";
import { profileForm } from "./profile";
import { familyRows } from "./family-manage";

export function applyAppearance(): void {
  const root = document.documentElement;
  root.dataset.size = effectiveTextSize();
  root.dataset.theme = state.theme;
  const dark = state.theme === "dark" || (state.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  // 「only light」는 휴대폰이 밝은 화면을 멋대로 어둡게 바꾸지 말라는 표시다.
  const scheme = state.theme === "light" ? "only light" : state.theme === "dark" ? "dark" : "light dark";
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", scheme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#101114" : "#f4f3f8");
}

const SIZE_NAME = { normal: "보통", large: "크게", xlarge: "아주 크게" };

/** 글자 크기 고르는 칸 + 고른 크기로 보이는 모습 미리보기 */
export function textSizePicker(): HTMLElement {
  const preview = h("div", { class: "size-preview" });
  const draw = () => {
    const size = effectiveTextSize();
    preview.dataset.size = size;
    preview.replaceChildren(
      h("b", {}, "오늘의 운세 82점"),
      h("span", {}, "마음 편히 하루를 시작해 보세요."),
      h("small", {}, state.textSize === "auto" ? `자동: 지금 폰 설정에 맞춰 「${SIZE_NAME[size]}」로 보여요` : `「${SIZE_NAME[size]}」로 보여요`));
  };
  draw();
  const seg = segmented<typeof state.textSize>("글자 크기", [["auto", "폰 따라"], ["normal", "보통"], ["large", "크게"], ["xlarge", "아주 크게"]], state.textSize, (v) => {
    state.textSize = v;
    save();
    applyAppearance();
    draw();
  });
  return h("div", {}, seg, preview);
}

const VERSION = "0.2";

/** 저장한 파일을 고르는 칸. 보이지 않게 두고 버튼으로 연다. */
export function backupPicker(done: () => void): HTMLInputElement {
  const file = h("input", { type: "file", accept: ".json,application/json", hidden: true });
  file.onchange = async () => {
    const picked = file.files?.[0];
    if (!picked) return;
    try {
      if (picked.size > BACKUP_MAX_BYTES) throw new Error("백업 파일이 너무 커요. 2MB보다 작은 파일을 골라 주세요.");
      const n = await importBackup(await picked.text());
      toast(`가족 ${n.profiles}명, 날짜 ${n.anniversaries}개를 가져왔어요.`);
      done();
    } catch (error) {
      toast((error as Error).message);
    }
    file.value = ""; // 같은 파일을 다시 골라도 반응하게 한다.
  };
  return file;
}

/** 휴대폰을 바꿀 때를 위한 내보내기·가져오기. */
function backupBody(done: () => void): HTMLElement[] {
  const file = backupPicker(done);
  return [
    h("p", {}, "휴대폰을 바꾸기 전에 저장해 두세요. 파일에는 가족의 생년월일·일기·관상·손금 풀이가 들어 있으니 조심해서 보관하세요."),
    h("div", { class: "actions" },
      button("파일로 저장", exportBackup, "btn secondary"),
      button("파일에서 가져오기", () => file.click(), "btn secondary")),
    file];
}

/** 약관 파일의 본문을 그대로 창에 보여 준다. 한 번 연 앱은 인터넷 없이도 열린다. */
async function openDocument(file: string, title: string): Promise<void> {
  try {
    const response = await fetch(new URL(`./${file}`, document.baseURI));
    if (!response.ok) throw new Error();
    const main = new DOMParser().parseFromString(await response.text(), "text/html").querySelector("main")!;
    sheet(title, ...Array.from(main.children));
  } catch {
    toast("내용을 열지 못했어요. 인터넷을 확인해 주세요.");
  }
}

/** 화면 사용 횟수와 오류 기록. 누르기 전에는 아무 데도 보내지 않는다. */
function usageBody(): HTMLElement[] {
  const box = h("div", {});
  const draw = () => {
    const usage = readUsage();
    const top = Object.entries(usage.counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    box.replaceChildren(
      h("p", {}, `${usage.since}부터 이 휴대폰에만 적어 둔 기록이에요. 이름·생일·일기는 들어가지 않아요.`),
      h("p", {}, top.length ? `많이 본 화면: ${top.map(([name, n]) => `${name} ${n}번`).join(", ")}` : "아직 기록이 없어요."),
      h("p", {}, `오류 ${usage.errors.length}건`),
      h("div", { class: "actions" },
        button("만든 사람에게 보내기", () => void share(usageReport(`${VERSION} (${__BUILT__})`)), "btn secondary"),
        button("기록 지우기", () => { clearUsage(); draw(); }, "btn outline")));
  };
  draw();
  return [box];
}

const about = (): HTMLElement[] => [
  h("p", {}, `버전 ${VERSION} · ${__BUILT__}에 업데이트한 화면이에요.`),
  h("h3", {}, "개인정보"),
  h("p", {}, "입력한 생년월일과 일기는 이 휴대폰에만 저장하며, 내일빛 서버로 보내지 않아요. 관상·손금 사진은 저장하지 않고 풀이 글만 남겨요. 몇 명이 쓰는지 알기 위해 앱을 연 횟수만 세요."),
  h("p", {}, "「보내기」를 누르면 보내는 내용이 고른 앱으로 전달돼요. 카카오톡 버튼이 있는 화면에서는 카카오의 프로그램을 불러와요."),
  h("p", {}, "가족을 지우거나 브라우저의 사이트 데이터를 삭제하면 기록이 지워져요."),
  h("h3", {}, "이용 안내"),
  h("p", {}, "만세력·명리 규칙을 단순하게 옮긴 참고용이에요. 전문가의 상담, 의료·법률·투자 판단을 대신하지 않아요."),
  h("h3", {}, "약관과 개인정보"),
  h("div", { class: "actions" },
    button("개인정보 처리방침", () => void openDocument("privacy.html", "개인정보 처리방침"), "btn secondary"),
    button("이용약관·오픈소스", () => void openDocument("terms.html", "이용약관"), "btn secondary")),
];

/** 줄 앞의 작은 그림. 펼침 표시(화살표)와 섞이지 않게 따로 감싼다. */
const mark = (name: IconName) => h("i", { class: "row-mark" }, icon(name));
const withMark = (button: HTMLButtonElement, name: IconName) => {
  button.prepend(mark(name));
  return button;
};

/** 목록의 한 줄 — 누르면 아래에 펼쳐진다. */
function row(picture: IconName, label: string, value: string, ...body: (Node | null)[]): HTMLDetailsElement {
  return h("details", { class: "row" },
    h("summary", {}, mark(picture), h("span", {}, label), h("em", {}, value), icon("go")),
    h("div", { class: "row-body" }, ...body.filter((n): n is Node => !!n)));
}

/** 펼친 줄에서 하나를 고르면 오른쪽의 값도 함께 바꾼다. */
function pickRow<T extends string | number>(picture: IconName, label: string, name: string, options: [T, string][], value: T, onpick: (v: T) => void, ...more: (Node | null)[]): HTMLDetailsElement {
  const nameOf = (v: T) => options.find(([o]) => o === v)?.[1] ?? "";
  const box: HTMLDetailsElement = row(picture, label, nameOf(value), choices<T>(name, options, value, (v) => {
    box.querySelector("em")!.textContent = nameOf(v);
    onpick(v);
  }), ...more);
  return box;
}

const group = (title: string, ...rows: (Node | null)[]) =>
  [h("h2", { class: "group-title" }, title), h("div", { class: "group" }, ...rows.filter((n): n is Node => !!n))];

export async function renderSettings(): Promise<HTMLElement[]> {
  const root = h("div", {});
  const draw = () => {
    // 백업 안내 말은 길어서 오른쪽이 아니라 이름 아랫줄에 둔다.
    const backupRow = row("archive", "백업·옮기기", "", ...backupBody(() => dispatchEvent(new Event("redraw"))));
    backupRow.querySelector("em")!.remove();
    backupRow.querySelector("summary > span")!.append(h("small", {}, state.lastBackup ? `최근 ${state.lastBackup.slice(5).replace("-", "/")}` : "한 번 저장해 주세요"));
    const familyGroup = group("가족·백업",
      ...familyRows(edit),
      button("＋ 가족 추가", () => edit(null), "row add"),
      backupRow);
    familyGroup[1].classList.add("settings-family");

    root.replaceChildren(
      ...group("보기 편하게",
        h("div", { class: "row-body open" }, h("p", { class: "label" }, mark("textsize"), "글자 크기"),
          textSizePicker()),
        pickRow<typeof state.theme>("palette", "화면 색", "화면 색", [["light", "밝게"], ["dark", "어둡게"], ["auto", "휴대폰 따라"]], state.theme, (v) => {
          state.theme = v;
          save();
          applyAppearance();
        }, h("p", { class: "note" }, "「밝게」인데도 어둡게 보이면 인터넷 앱이 색을 바꾸는 거예요. 삼성 인터넷은 메뉴(≡) → 설정에서 「다크 모드」를 꺼 주세요."), leaveButton("btn big secondary")),
        pickRow<typeof state.swipeSensitivity>("hand", "손짓 움직임", "손짓 민감도", [["roomy", "넉넉하게"], ["normal", "보통"], ["quick", "빠르게"]], state.swipeSensitivity, (v) => {
          state.swipeSensitivity = v;
          save();
        }, h("p", { class: "note" }, "좌우로 밀어 탭을 바꿀 때 필요한 움직임 거리를 골라요. 위아래 스크롤은 그대로예요.")),
        pickRow<typeof state.focus>("star", "관심 분야", "관심 분야", FOCUS, state.focus, (v) => {
          state.focus = v;
          save();
        }, h("p", { class: "note" }, "고른 분야를 먼저 보여 드려요.")),
        pickRow<number>("speak", "읽어 주는 빠르기", "읽기 속도", [[0.7, "천천히"], [0.85, "보통"], [1.05, "빠르게"]], state.speechRate, (v) => {
          state.speechRate = v;
          save();
        }, speakButton(() => "이 빠르기로 읽어 드려요."))),
      ...group("처음 화면",
        pickRow<typeof state.startStyle>("phone", "처음 화면 모양", "처음 화면 모양", [["light", "빛 받기 카드"], ["classic", "이전 화면"]], state.startStyle, (v) => {
          state.startStyle = v;
          save();
        }, h("p", { class: "note" }, "「빛 받기 카드」는 버튼을 누르면 카드가 열려요. 「이전 화면」은 누르면 바로 오늘 화면으로 가요.")),
        pickRow<string>("speak", "빛 받을 때 소리", "빛 받기 소리", [["on", "켜기"], ["off", "끄기"]], state.lightSound ? "on" : "off", (v) => {
          state.lightSound = v === "on";
          save();
        }, h("p", { class: "note" }, "시작 화면에서 「빛 받기」를 누를 때 나는 종소리예요.")),
        withMark(button("처음 화면 보기", () => dispatchEvent(new Event("show-landing")), "row"), "spark")),
      ...familyGroup,
      ...group("관리",
        withMark(button("매일 아침 알림 받기", openReminder, "row"), "bell"),
        row("phone", "휴대폰에 설치·업데이트", "", installBox()),
        row("share", "앱 알려주기", "",
          kakaoApp(),
          withIcon(button("문자로 보내기", smsApp, "btn big secondary"), "share"),
          button("다른 방법으로 공유", () => void shareApp(), "btn big secondary")),
        row("graph", "앱 사용 기록", "", ...usageBody()),
        row("info", "앱 정보·개인정보", __BUILT__.replace(/(\d+)월 (\d+)일.*/, "$1/$2"), ...about())));
  };
  const edit = (id: string | null) => {
    root.replaceChildren(
      arrowButton("prev", "돌아가기", draw, true),
      profileForm(state.profiles.find((p) => p.id === id) ?? null, () => {
        draw();
        toast(id === null ? "가족을 추가했어요." : "가족 정보를 고쳤어요.");
        scrollTo(0, 0);
      }, true));
    scrollTo(0, 0);
  };
  draw();
  return [root];
}
