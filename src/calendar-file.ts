/** 기념일을 휴대폰 달력 파일(.ics)로 만든다. 음력은 해마다의 양력 날짜를 따로 넣는다. */
import { download } from "./card-image";
import type { Anniversary } from "./store";

export type Occurrence = Anniversary & { next: string };

const escape = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
/** 한 줄은 75바이트까지: 넘으면 다음 줄을 빈칸으로 시작해 이어 쓴다. */
const fold = (line: string): string => {
  let out = "", size = 0;
  for (const ch of line) {
    const bytes = new TextEncoder().encode(ch).length;
    if (size + bytes > 75) {
      out += "\r\n ";
      size = 1;
    }
    out += ch;
    size += bytes;
  }
  return out;
};
const compact = (iso: string) => iso.replaceAll("-", "");
const nextDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

export function toCalendar(rows: Occurrence[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const events = rows.flatMap((r) => {
    const title = escape(r.title);
    // 하루 종일 일정: 전날 오전 9시와 당일 오전 9시에 알린다.
    const alarm = (trigger: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, `TRIGGER:${trigger}`, "END:VALARM"];
    return [
      "BEGIN:VEVENT",
      // 같은 날짜를 다시 넣어도 겹치지 않도록 늘 같은 번호를 쓴다.
      `UID:${r.id}-${compact(r.next)}@harubit`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(r.next)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(r.next))}`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${r.calendar === "lunar" ? "음력" : "양력"} ${r.month}월 ${r.day}일 (하루빛)`,
      ...alarm("-PT15H"),
      ...alarm("PT9H"),
      "END:VEVENT",
    ];
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//harubit//KO", "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR", ""].map(fold).join("\r\n");
}

export const saveCalendar = (rows: Occurrence[]): void =>
  download(new Blob([toCalendar(rows)], { type: "text/calendar;charset=utf-8" }), "harubit-days.ics");

/** 날마다 같은 시각에 알리는 일정. 시각은 휴대폰의 현지 시각이다. */
export function dailyCalendar(hour: number, url: string, now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const title = "오늘의 운세 보기 (하루빛)";
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//harubit//KO", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT", "UID:daily@harubit", `DTSTAMP:${stamp}`,
    `DTSTART:${day}T${String(hour).padStart(2, "0")}0000`, "DURATION:PT5M", "RRULE:FREQ=DAILY",
    `SUMMARY:${title}`, `DESCRIPTION:${escape(url)}`, `URL:${url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", ""].map(fold).join("\r\n");
}

export const saveDaily = (hour: number): void =>
  download(new Blob([dailyCalendar(hour, new URL("./", document.baseURI).href)], { type: "text/calendar;charset=utf-8" }), "harubit-daily.ics");
