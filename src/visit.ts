/**
 * 몇 대의 휴대폰이 앱을 여는지 GoatCounter로 센다. 휴대폰마다 하루 한 번만 알린다.
 * 바깥 프로그램은 불러오지 않고 요청 하나만 보내며, 이름·생일 같은 입력한 정보와 화면 주소는 싣지 않는다.
 */
import { localDate } from "./store";

/** GoatCounter 가입 때 정한 코드(https://코드.goatcounter.com). 비어 있으면 세지 않는다. */
const CODE: string = import.meta.env.VITE_GOATCOUNTER || "naeilbit";
const KEY = "harubit.counted";

async function send(): Promise<void> {
  // 내 컴퓨터에서 시험할 때는 세지 않는다.
  if (!CODE || location.hostname !== "kunmani.github.io" || document.hidden || !navigator.onLine) return;
  try {
    const today = localDate();
    if (localStorage.getItem(KEY) === today) return;
    localStorage.setItem(KEY, today);
    const url = `https://${CODE}.goatcounter.com/count?p=/harubit&t=harubit&rnd=${Date.now()}`;
    await fetch(url, { mode: "no-cors", credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", keepalive: true });
  } catch {
    // 보내지 못했으면 다음에 다시 센다.
    try { localStorage.removeItem(KEY); } catch { /* 저장소를 못 쓰면 넘어간다 */ }
  }
}

/** 크롬으로 넘어가는 화면을 두 번 세지 않도록 잠깐 머문 뒤에 센다. */
export function countVisits(): void {
  const later = () => void setTimeout(() => void send(), 3000);
  later();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) later();
  });
}
