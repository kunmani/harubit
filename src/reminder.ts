/** 아침 알림 — 서버 없이 휴대폰 달력의 반복 일정으로 알린다. */
import { saveDaily } from "./calendar-file";
import { withIcon } from "./icons";
import { button, choices, h, sheet, toast } from "./ui";

export function openReminder(): void {
  let hour = 8;
  const close = sheet("매일 아침 알려 드릴까요?",
    h("p", {}, "휴대폰 달력에 날마다 반복되는 알림을 넣어요."),
    choices<number>("알림 시각", [[7, "오전 7시"], [8, "오전 8시"], [9, "오전 9시"], [21, "밤 9시"]], hour, (v) => (hour = v)),
    withIcon(button("휴대폰 달력에 넣기", () => {
      saveDaily(hour);
      close();
      toast("달력 파일을 저장했어요. 파일을 눌러 달력에 추가하세요.");
    }, "btn big"), "bell"),
    h("p", { class: "note" }, "그만 받으려면 달력에서 「오늘의 운세 보기」 반복 일정을 지우세요."));
}
