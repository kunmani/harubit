import { device } from "./install";
import { toast } from "./ui";

/** 휴대폰의 공유 창을 열고, 없으면 복사한다. */
export async function share(text: string, url?: string): Promise<void> {
  try {
    if (navigator.share) await navigator.share({ text, url });
    else {
      await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
      toast("복사했습니다. 문자나 카카오톡에 붙여 넣으세요.");
    }
  } catch (error) {
    if ((error as Error).name !== "AbortError") toast("보내지 못했습니다.");
  }
}

export const shareApp = () => share("미래의 내가 보낸 빛, 운세 앱 '내일빛'이에요. 눌러서 열어 보세요.", new URL("./", document.baseURI).href);

/** 문자 앱을 글과 주소가 채워진 채로 연다. 받는 사람은 문자 앱에서 고른다. */
export function smsApp(): void {
  const text = `제가 쓰는 운세 앱 '내일빛'이에요. 한번 보세요.
${new URL("./", document.baseURI).href}`;
  const { os } = device();
  // 문자를 보낼 수 없는 기기에서는 복사한다.
  if (os === "other") {
    void (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(() => toast("복사했습니다. 휴대폰 문자에 붙여 넣으세요."), () => toast("보내지 못했습니다."));
    return;
  }
  // 아이폰과 안드로이드는 본문을 붙이는 기호가 다르다.
  location.href = `sms:${os === "ios" ? "&" : "?"}body=${encodeURIComponent(text)}`;
}
