// 빌드 결과(dist)를 휴대폰 크기의 Edge에서 처음 사용 → 화면 5개 → 오프라인까지 확인. 먼저 npm run build.
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, devices } from "playwright";
import { preview } from "vite";

const shots = process.argv[2] ?? "test-results";
mkdirSync(shots, { recursive: true });
const server = await preview({ preview: { port: 4319, strictPort: true } });
const url = server.resolvedUrls.local[0];
// 카메라 확인에는 브라우저의 가짜 카메라를 쓴다.
const browser = await chromium.launch({ channel: "msedge", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const context = await browser.newContext({ ...devices["Galaxy S9+"], locale: "ko-KR", timezoneId: "Asia/Seoul", reducedMotion: "reduce", permissions: ["camera"] });
const page = await context.newPage();
await page.addInitScript(() => localStorage.setItem("harubit2.installed", "1"));
const errors = [];
// 탭 아이콘 요청은 화면을 옮길 때 브라우저가 스스로 취소하기도 한다. 아이콘이 열리는지는 아래에서 따로 확인한다.
page.on("requestfailed", (r) => {
  const canceled = r.failure()?.errorText === "net::ERR_ABORTED";
  if (canceled && (r.url().endsWith("/icon.svg") || r.url().includes("/pyodide/"))) return;
  errors.push(`요청 실패 ${r.url()} ${r.failure()?.errorText}`);
});
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error" && !m.text().startsWith("INFO: Created TensorFlow Lite")) errors.push(m.text());
});
page.on("dialog", (d) => d.accept());

const must = async (text) => page.getByText(text).first().waitFor({ timeout: 60000 });
const noSideScroll = async (where) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (over > 0) errors.push(`${where}: 가로 넘침 ${over}px`);
};
const buttonContrast = async (locator, againstPage = false) => locator.evaluate((node, againstPage) => {
  const style = getComputedStyle(node);
  const rgb = (color) => (color.match(/[\d.]+/g) ?? []).map(Number);
  let foreground = rgb(style.color);
  let background = rgb(style.backgroundColor);
  if (againstPage) {
    const probe = document.createElement("span");
    probe.style.backgroundColor = "var(--bg)";
    node.append(probe);
    foreground = background;
    background = rgb(getComputedStyle(probe).backgroundColor);
    probe.remove();
  }
  if (foreground.length < 3 || background.length < 3 || (background.length === 4 && background[3] < 1)) return 0;
  const luminance = (values) => values.slice(0, 3).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }).reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
  const [a, b] = [luminance(foreground), luminance(background)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}, againstPage);
const shot = async (name) => {
  await noSideScroll(name);
  await page.screenshot({ path: `${shots}/${name}.png` });
};
const tab = async (name) => {
  if (name === "좋은 날") return page.goto(url + "#calendar");
  // 달력은 화면 전체를 써서 아래 메뉴가 없다. 닫고 옮긴다.
  if (page.url().endsWith("#calendar")) {
    await page.getByRole("button", { name: "닫기 ✕" }).click();
    await page.locator("#tabs").waitFor();
  }
  if (name !== "설정") return page.locator("#tabs a", { hasText: name === "나" ? "관상 손금" : name }).click();
  if (!page.url().endsWith("#settings")) await page.locator("a.gear[href='#settings']").click();
};

// 다시 온 사람: 「빛 받기」 → 빛 카드 → 「오늘 자세히 보기」. 오늘 이미 받았으면 카드가 바로 나온다.
let reopened = 0;
const receive = async () => {
  const hold = page.getByRole("button", { name: "빛 받기" });
  const more = page.getByRole("button", { name: "시작하기" });
  await page.locator(".light-hold:visible, .light-card").first().waitFor({ timeout: 60000 });
  if (await hold.isVisible()) await hold.click();
  else reopened++;
  await more.click({ timeout: 60000 });
};

try {
  let t = Date.now();
  await page.goto(url);
  await must("빛 받기");
  const startButton = page.locator(".landing .btn.start");
  const originalTheme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  for (const [theme, scheme] of [["light", "light"], ["dark", "light"], ["auto", "dark"]]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
    const textContrast = await buttonContrast(startButton);
    const backgroundContrast = await buttonContrast(startButton, true);
    if (textContrast < 4.5 || backgroundContrast < 3)
      errors.push(`시작 버튼 명암 부족 (${theme}/${scheme}): 글씨 ${textContrast.toFixed(2)}, 바탕 ${backgroundContrast.toFixed(2)}`);
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.evaluate((value) => {
    if (value === null) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", value);
  }, originalTheme);
  const originalViewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 568 });
  const startBox = await startButton.boundingBox();
  if (!startBox || startBox.y < 0 || startBox.y + startBox.height > 568 || startBox.height < 44)
    errors.push("작은 화면에서 시작 버튼이 잘리거나 누르기 어려움");
  // 흔한 휴대폰 높이에서는 첫 화면이 밀지 않고 한 번에 다 보여야 한다.
  for (const [width, height] of [[360, 640], [384, 720], [412, 780]]) {
    await page.setViewportSize({ width, height });
    const over = await page.locator(".landing").evaluate((n) => n.scrollHeight - n.clientHeight);
    if (over > 0) errors.push(`첫 화면 아래 잘림 ${width}x${height}: ${over}px`);
  }
  await page.setViewportSize(originalViewport);
  await page.getByRole("button", { name: "업데이트하기" }).waitFor();
  if (await page.locator("#app").evaluate((node) => getComputedStyle(node).touchAction) !== "pan-y")
    errors.push("좌우 쓸기를 받는 화면 설정이 없음");
  await Promise.all([
    page.waitForURL(/\?updated=\d+/),
    page.getByRole("button", { name: "업데이트하기" }).click(),
  ]);
  await must("지금 보이는 화면이 최신이에요");
  await page.getByRole("img", { name: "내일빛 별" }).waitFor();
  await shot("0-landing");
  await page.getByRole("button", { name: "빛 받기" }).click();
  await must("빛이");
  await shot("0-letter");
  await page.getByRole("button", { name: "알려주기" }).click();
  await shot("1-first");
  const originalSize = await page.evaluate(() => document.documentElement.getAttribute("data-size"));
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 640 });
    for (const size of ["normal", "large", "xlarge"]) {
      await page.evaluate((value) => {
        document.documentElement.setAttribute("data-size", value);
        window.dispatchEvent(new Event("storage-error"));
      }, size);
      const bounds = await page.locator("#toast").evaluate((toast) => {
        const box = toast.getBoundingClientRect();
        const text = toast.querySelector("span").getBoundingClientRect();
        const close = toast.querySelector("button").getBoundingClientRect();
        const tabs = document.querySelector("#tabs");
        const floor = tabs.hidden ? innerHeight : tabs.getBoundingClientRect().top;
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, floor,
          textLeft: text.left, textRight: text.right, closeLeft: close.left, closeRight: close.right };
      });
      if (bounds.left < -0.5 || bounds.right > width + 0.5 || bounds.textLeft < bounds.left - 0.5 ||
          bounds.textRight > bounds.right + 0.5 || bounds.closeLeft < bounds.left - 0.5 || bounds.closeRight > bounds.right + 0.5 ||
          bounds.top < 0 || bounds.bottom > bounds.floor + 1)
        errors.push(`${width}px ${size} 알림이나 닫기 버튼이 화면 밖에 있거나 아래 메뉴를 가림: ${JSON.stringify(bounds)}`);
      await page.getByRole("button", { name: "알림 숨기기" }).click();
    }
  }
  await page.evaluate((value) => {
    if (value === null) document.documentElement.removeAttribute("data-size");
    else document.documentElement.setAttribute("data-size", value);
  }, originalSize);
  await page.setViewportSize(originalViewport);
  const primaryAppearance = await page.getByRole("button", { name: "다음: 생년월일" }).evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.backgroundColor, style.color, style.borderRadius];
  });
  await page.getByLabel("이름 또는 별명").fill("순자");
  await page.waitForTimeout(2500);
  const updateDuringEdit = await page.evaluate(() => {
    navigator.serviceWorker.dispatchEvent(new Event("controllerchange"));
    return new Promise((resolve) => setTimeout(() => resolve(document.querySelector('input[aria-label="이름 또는 별명"]')?.value), 150));
  });
  if (updateDuringEdit !== "순자") errors.push("업데이트 때문에 쓰던 이름이 사라짐");
  await must("새 화면을 준비했어요");
  await page.getByRole("button", { name: "다음: 생년월일" }).click();
  const year = await page.getByLabel("태어난 해").inputValue();
  if (year !== "1980") errors.push(`태어난 해 기본값 ${year}`);
  await page.getByRole("button", { name: "음력" }).click();
  await page.getByLabel("태어난 해").fill("19");
  await page.getByRole("button", { name: "다음: 선택 정보" }).click();
  await must("네 자리 숫자로 적어 주세요");
  await page.getByLabel("태어난 해").fill("1948");
  await must("1948년생 · 올해 만");
  await page.getByLabel("월", { exact: true }).selectOption("3");
  await page.getByLabel("일", { exact: true }).selectOption("15");
  if ((await page.locator(".year-note").innerText()).includes("띠"))
    errors.push("음력 생일의 띠를 입춘 계산 전에 단정함");
  await page.getByRole("button", { name: "다음: 선택 정보" }).click();
  await page.getByLabel("태어난 시간").selectOption("8");
  await Promise.all([
    page.waitForEvent("framenavigated"),
    page.getByRole("button", { name: "저장하기" }).click(),
  ]);
  await must("빛 받기");
  // 처음 받는 빛은 태어난 밤의 달이다.
  await page.getByRole("button", { name: "빛 받기" }).click();
  await page.locator(".light-moon").waitFor({ timeout: 60000 });
  await must("일째 빛나는 중");
  await shot("1-birth-night");
  if ((await page.locator(".light-result button.btn").count()) !== 1) errors.push("카드 화면의 버튼이 하나가 아님");
  await page.getByRole("button", { name: "시작하기" }).click();
  await page.locator(".today-hero", { hasText: "순자님" }).waitFor({ timeout: 60000 });
  console.log(`첫 계산까지 ${Date.now() - t}ms`);
  // 앱을 연 첫날에는 덕담이 한 번 올라온다.
  const wish = page.getByRole("dialog", { name: "내일의 내가 보낸 한마디" });
  await wish.getByText("순자님").first().waitFor();
  await shot("2-wish");
  await wish.getByRole("button", { name: "닫기" }).click();
  await shot("2-today");

  // 압축형 기본 화면: 점수·할 일·조심할 일, 눌러서 보는 여섯 칸
  await page.locator(".mascot-img").waitFor();
  // 캐릭터를 누르면 다섯 캐릭터 창이 뜨고, 처음에는 내 캐릭터 설명이 나온다.
  await page.locator(".mascot-open").click();
  const cast = page.getByRole("dialog", { name: "다섯 캐릭터" });
  await cast.getByText("왜 ").waitFor();
  if ((await cast.locator(".cast-item").count()) !== 5) errors.push("캐릭터가 다섯이 아님");
  await cast.locator(".cast-item.side-1").click();
  await cast.getByText("누구의 캐릭터일까요?").waitFor();
  await shot("2-cast");
  await cast.getByRole("button", { name: "닫기" }).click();
  await must("1일째");
  await must("분야별 운세");
  if (!/가장 좋은 분야|비슷해요/.test(await page.locator(".areas-best").innerText())) errors.push("가장 좋은 분야 안내가 없음");
  // 내일 미리 보기는 저녁에는 카드, 낮에는 목록 줄로 하나만 있다.
  await page.getByRole("button", { name: /내일 미리 보기/ }).click();
  const tomorrow = page.getByRole("dialog", { name: "내일 미리 보기" });
  await tomorrow.getByRole("heading", { name: "챙길 것" }).waitFor();
  await shot("2-tomorrow");
  await tomorrow.getByRole("button", { name: "닫기" }).click();
  await must("총운 읽기");
  await must("내 운세 더 알아보기");
  await must("해 보기");
  if (await page.locator(".today-trend, .score-trend, .nav-strip, .today-side").count()) errors.push("예전 오늘 화면의 흐름 3칸·바로 가기 칸이 남아 있음");
  if ((await page.locator(".more-group").count()) !== 3) errors.push("목록 묶음이 세 개가 아님");
  if (!(await page.locator(".today-hero").evaluate((hero) =>
    !!(hero.querySelector("h2").compareDocumentPosition(hero.querySelector(".today-flow")) & Node.DOCUMENT_POSITION_FOLLOWING) &&
    !!(hero.querySelector(".today-flow").compareDocumentPosition(hero.querySelector(".guide")) & Node.DOCUMENT_POSITION_FOLLOWING))))
    errors.push("한 줄 제목 → 어제·이번 주 흐름 → 오늘의 실천 순서가 아님");
  if (!(await page.locator(".today-flow").innerText()).includes("주 평균")) errors.push("흐름 한 줄에 이번 주 평균이 없음");
  await page.getByRole("button", { name: "운세 일기" }).click();
  await page.getByRole("dialog", { name: "운세 일기" }).getByRole("button", { name: "좋았어요" }).waitFor();
  await page.locator(".diary-month-fold summary").click();
  await must("기록 달력으로 보기");
  await page.getByRole("button", { name: "이전 달" }).click();
  await page.getByRole("button", { name: "다음 달", exact: true }).click();
  await page.getByRole("button", { name: "닫기" }).click();
  const height = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  console.log(`간단히 오늘 화면 길이(작은 휴대폰): 화면 ${height.toFixed(1)}장`);
  // 10~2월에는 신년운세 버튼만큼 길어지는 것을 받아들인다.
  const season = await page.locator(".newyear-strip").count();
  // 저녁 6시부터는 「내일 미리 보기」 칸이 하나 더 붙는다.
  const eveningCard = await page.locator(".tomorrow-card").count();
  if (height > (season ? 3.2 : 3.1) + (eveningCard ? 0.2 : 0)) errors.push(`오늘 화면이 다시 길어짐: ${height.toFixed(1)}장`);
  const tabLabels = await page.locator("#tabs a").allTextContents();
  if (tabLabels.join("|") !== "오늘|운세|관상 손금|재미|가족") errors.push(`하단 탭 순서가 다름: ${tabLabels.join(",")}`);
  // 신년운세 시기(10~2월)에는 아직 안 본 「운세」 메뉴에 점이 붙고, 보고 있는 메뉴에는 붙지 않는다.
  const newYearSeason = new Date().getMonth() >= 9 || new Date().getMonth() < 2;
  const reading = await page.locator('#tabs a[href="#reading"] .tab-dot').count();
  const todayDot = await page.locator('#tabs a[href="#today"] .tab-dot').count();
  if (newYearSeason && reading !== 1) errors.push("신년운세 시기인데 운세 메뉴에 점이 없음");
  if (todayDot !== 0) errors.push("보고 있는 오늘 메뉴에 점이 붙음");
  await page.locator("#tabs").screenshot({ path: `${shots}/2-tab-dot.png` });
  const areaBars = await page.locator(".areas-card .area-mini").count();
  if (areaBars !== 6) errors.push(`분야 막대가 6개가 아님: ${areaBars}`);
  const tabsWidth = await page.locator("#tabs").evaluate((node) => node.getBoundingClientRect().width);
  const tabsSize = await page.locator("#tabs").evaluate((node) => ({
    height: node.getBoundingClientRect().height,
    minTarget: Math.min(...[...node.querySelectorAll("a")].map((link) => link.getBoundingClientRect().height)),
    bottom: node.getBoundingClientRect().bottom,
  }));
  if (tabsSize.height > 60 || tabsSize.minTarget < 44 || (page.viewportSize().height - tabsSize.bottom < 4 || page.viewportSize().height - tabsSize.bottom > 16))
    errors.push(`하단 메뉴 크기 또는 위치가 적절하지 않음: ${JSON.stringify(tabsSize)}`);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const lastTodayTile = await page.locator(".today-main > :last-child").boundingBox();
  const menuBox = await page.locator("#tabs").boundingBox();
  if (!lastTodayTile || !menuBox || lastTodayTile.y + lastTodayTile.height > menuBox.y)
    errors.push("오늘 화면의 마지막 바로가기가 하단 메뉴에 가려짐");
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 640 });
    for (const size of ["normal", "large", "xlarge"]) {
      await page.evaluate((value) => document.documentElement.setAttribute("data-size", value), size);
      await page.locator(".today-main > :last-child").evaluate((node) => node.scrollIntoView({ block: "end", behavior: "instant" }));
      const layout = await page.evaluate(() => {
        const tabs = document.querySelector("#tabs").getBoundingClientRect();
        const last = document.querySelector(".today-main > :last-child").getBoundingClientRect();
        const links = [...document.querySelectorAll("#tabs a")].map((link) => {
          const box = link.getBoundingClientRect();
          const label = link.querySelector(".tab-label").getBoundingClientRect();
          return { width: box.width, height: box.height, left: box.left, right: box.right, top: box.top, bottom: box.bottom,
            labelLeft: label.left, labelRight: label.right, labelTop: label.top, labelBottom: label.bottom };
        });
        return { tabsTop: tabs.top, lastBottom: last.bottom, links };
      });
      if (layout.lastBottom > layout.tabsTop + 1 || layout.links.some((link) =>
        link.width < 44 || link.height < 44 || link.labelLeft < link.left - 0.5 || link.labelRight > link.right + 0.5 ||
        link.labelTop < link.top - 0.5 || link.labelBottom > link.bottom + 0.5))
        errors.push(`${width}px ${size} 하단 메뉴 또는 본문이 잘림: ${JSON.stringify(layout)}`);
    }
  }
  await page.evaluate((value) => {
    if (value === null) document.documentElement.removeAttribute("data-size");
    else document.documentElement.setAttribute("data-size", value);
  }, originalSize);
  await page.setViewportSize(originalViewport);
  await page.evaluate(() => scrollTo(0, 0));
  const swipe = async (dx) => page.locator("#app").evaluate((node, distance) => {
    const start = { identifier: 7, target: node, clientX: distance < 0 ? 300 : 80, clientY: 260 };
    const move = { identifier: 7, target: node, clientX: start.clientX + distance * 0.55, clientY: 261 };
    const end = { identifier: 7, target: node, clientX: start.clientX + distance, clientY: 262 };
    node.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [new Touch(start)], changedTouches: [new Touch(start)] }));
    node.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, cancelable: true, touches: [new Touch(move)], changedTouches: [new Touch(move)] }));
    node.dispatchEvent(new TouchEvent("touchend", { bubbles: true, changedTouches: [new Touch(end)] }));
  }, dx);
  await swipe(-30);
  if (!page.url().endsWith("#today") && !page.url().endsWith("/")) errors.push("짧은 쓸기로 탭이 바뀜");
  const cancelSwipe = await page.locator("#app").evaluate((node) => {
    const start = new Touch({ identifier: 9, target: node, clientX: 280, clientY: 260 });
    const move = new Touch({ identifier: 9, target: node, clientX: 120, clientY: 261 });
    node.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [start], changedTouches: [start] }));
    node.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, cancelable: true, touches: [move], changedTouches: [move] }));
    node.dispatchEvent(new TouchEvent("touchcancel", { bubbles: true, changedTouches: [move] }));
    return node.style.transform;
  });
  if (cancelSwipe) errors.push("취소한 쓸기 뒤 화면 이동 값이 남음");
  await swipe(-150);
  await page.locator('#tabs a[href="#reading"].swipe-left').waitFor();
  const afterSwipeWidth = await page.locator("#tabs").evaluate((node) => node.getBoundingClientRect().width);
  if (Math.abs(afterSwipeWidth - tabsWidth) > 1) errors.push(`쓸기 중 하단 메뉴 폭이 변함: ${tabsWidth} → ${afterSwipeWidth}`);
  await page.locator(".span-card .cols").waitFor();
  await swipe(-150);
  if (!page.url().endsWith("#reading")) errors.push("빠른 연속 쓸기로 탭이 두 번 바뀜");
  await page.waitForTimeout(450);
  if (await page.locator("#app").getAttribute("data-slide") !== "next") errors.push("다음 탭 움직임 표시가 없음");
  await swipe(150);
  await page.locator(".today-hero").waitFor();
  await page.evaluate(() => scrollTo(0, 80));
  const todayTab = page.locator("#tabs a", { hasText: "오늘" });
  await todayTab.evaluate((node) => {
    node.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 8, pointerType: "touch", isPrimary: true }));
  });
  await page.waitForTimeout(600);
  await todayTab.evaluate((node) => {
    node.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 8, pointerType: "touch", isPrimary: true }));
  });
  await page.waitForFunction(() => scrollY === 0);
  await must("가족 정보 파일로 저장");
  await page.getByRole("button", { name: "다음 달에 보기" }).click();
  await page.getByText("가족 정보 파일로 저장").waitFor({ state: "detached" });
  await page.screenshot({ path: `${shots}/2-today-full.png`, fullPage: true });
  const tabPosition = async () => page.locator("#tabs").evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { top: Math.round(box.top), bottom: Math.round(box.bottom) };
  });
  const fixedTabs = await tabPosition();
  await tab("재미");
  await page.waitForTimeout(100);
  const funTabs = await tabPosition();
  if (Math.abs(funTabs.bottom - fixedTabs.bottom) > 2) errors.push(`재미 이동 중 하단 메뉴 위치가 변함: ${fixedTabs.bottom} → ${funTabs.bottom}`);
  await tab("가족");
  await page.waitForTimeout(500);
  const familyTabs = await tabPosition();
  if (Math.abs(familyTabs.bottom - fixedTabs.bottom) > 2) errors.push(`가족 이동 후 하단 메뉴 위치가 변함: ${fixedTabs.bottom} → ${familyTabs.bottom}`);
  await tab("오늘");
  const total = (await page.locator(".today-hero .ring strong").innerText()).replace(/\D/g, "");
  await page.getByRole("button", { name: "총운 읽기" }).click();
  const totalSheet = page.getByRole("dialog", { name: "오늘의 총운" });
  const totalVisible = await totalSheet.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return [...node.querySelectorAll("h2, p.lead")].slice(0, 2).every((item) => {
      const rect = item.getBoundingClientRect();
      return rect.top >= box.top && rect.bottom <= Math.min(box.bottom, innerHeight);
    });
  });
  if (!totalVisible) errors.push("오늘의 총운 창에서 제목이나 첫 문장이 잘림");
  await must("쉽게 풀면");
  await page.getByText("점일까요?").click();
  await must("누구나 시작하는 점수");
  await totalSheet.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: "이번 주 흐름" }).click();
  await must("월요일부터 일요일까지");
  await must("앞으로 30일 좋은 날 3일");
  const firstSheet = page.locator(".sheet[open]").last();
  await firstSheet.evaluate((node) => { node.scrollTop = 300; });
  await firstSheet.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: "이번 주 흐름" }).click();
  await must("월요일부터 일요일까지");
  if (await page.locator(".sheet[open]").last().evaluate((node) => node.scrollTop) !== 0)
    errors.push("새 아래 창이 위에서 열리지 않음");
  const inWeek = await page.locator(".day.today .points").innerText();
  await page.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: "오늘의 기운 · 행운" }).click();
  await must("나에게 힘이 되는 것");
  await page.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: /^오늘의 나/ }).click();
  await page.locator(".sheet .mytype").waitFor();
  await page.getByRole("button", { name: "닫기" }).click();
  if (total !== inWeek) errors.push(`오늘 점수(${total})와 일주일의 오늘(${inWeek})이 다름`);

  // 포춘쿠키: 「해 보기」 목록에서 열어 한마디를 보고 그림으로 보낼 수 있다.
  await page.getByRole("button", { name: /^포춘쿠키/ }).click();
  await page.getByRole("button", { name: "톡 눌러 열어 보세요" }).click();
  await page.locator(".cookie-line").waitFor();
  const [cookie] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => { navigator.canShare = () => false; })
      .then(() => page.getByRole("button", { name: "이 한마디 보내기" }).click()),
  ]);
  await cookie.saveAs(`${shots}/cookie-card.png`);
  await shot("2-cookie");
  if ((await page.getByRole("button", { name: "닫기" }).count()) !== 1)
    errors.push("겹친 창에서 닫기 버튼이 중복 노출됨");
  await page.getByRole("button", { name: "닫기" }).click();

  // 분야 타일은 늘 시트로 자세한 풀이를 보여준다.
  await page.locator(".areas-card").click();
  if ((await page.locator(".area-row").count()) !== 6) errors.push("분야별 운세가 6줄이 아님");
  await page.locator(".area-row", { hasText: "금전" }).click();
  await page.locator(".sheet .advice").waitFor();
  await shot("2-area-sheet");
  await page.getByRole("button", { name: "닫기" }).last().click();
  await page.getByRole("button", { name: "닫기" }).click();

  // 목록에서 다른 화면으로 간다.
  await page.locator(".top a.cal-link").click();
  await must("가족 생신·제사");
  await tab("오늘");

  // 목록 → 시간대·일기 등
  await page.getByRole("button", { name: "시간대별 흐름" }).click();
  if ((await page.locator(".sheet .hours li").count()) !== 9) errors.push("시간대별 운세 칸 수가 9가 아님");
  await page.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: "운세 일기" }).click();
  await page.getByRole("button", { name: "일기 저장" }).click();
  await must("먼저 골라 주세요");
  await page.getByRole("button", { name: "좋았어요" }).click();
  await page.getByLabel("한 줄 메모").fill("산책했다");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "fortune.state.v1") throw new DOMException("저장 실패", "QuotaExceededError");
      return original.call(this, key, value);
    };
    window.__restoreStorage = () => { Storage.prototype.setItem = original; };
  });
  await page.getByRole("button", { name: "일기 저장" }).click();
  await must("저장 공간이 부족해");
  if (await page.getByText("지난 기록 1일").count()) errors.push("일기 저장 실패 뒤 저장된 것으로 표시됨");
  await page.evaluate(() => window.__restoreStorage());
  await page.getByRole("button", { name: "일기 저장" }).click();
  await must("지난 기록 1일");
  await page.locator(".sheet .diary-month-fold summary").click();
  const recordedDay = page.locator(".sheet .diary-day.today");
  if (!(await recordedDay.innerText()).includes(`${total}점`)) errors.push("저장 직후 기록 달력에 오늘 점수가 표시되지 않음");
  await recordedDay.click();
  await must("산책했다");
  await page.getByRole("button", { name: "닫기" }).click();
  await must("기록을 남겼어요");

  // 사진 없이도 관상·손금 메뉴를 체험할 수 있고 결과는 문장만 저장된다.
  await tab("나");
  await page.locator(".me-card").first().waitFor();
  const meButton = page.getByRole("button", { name: "얼굴로 알아보기" });
  await meButton.evaluate((node) => {
    const start = new Touch({ identifier: 11, target: node, clientX: 300, clientY: 260 });
    const move = new Touch({ identifier: 11, target: node, clientX: 120, clientY: 262 });
    node.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [start], changedTouches: [start] }));
    node.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, cancelable: true, touches: [move], changedTouches: [move] }));
    node.dispatchEvent(new TouchEvent("touchend", { bubbles: true, cancelable: true, changedTouches: [move] }));
  });
  await page.getByRole("heading", { name: "재미", exact: true }).waitFor();
  await tab("나");
  await page.locator(".me-card").first().waitFor();
  const faceAfterSwipe = page.getByRole("button", { name: "얼굴로 알아보기" });
  // 이 앞 단계에서 만든 가짜 TouchEvent를 실제 탭과 겹치지 않게 하고, 버튼 처리 자체는 직접 실행한다.
  await faceAfterSwipe.evaluate((node) => node.onclick?.(new MouseEvent("click")));
  const blank = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nV0AAAAASUVORK5CYII=", "base64");
  await page.locator('input[type="file"][accept="image/*"]').last().setInputFiles({ name: "blank.png", mimeType: "image/png", buffer: blank });
  await must("얼굴을 찾지 못했어요");
  await page.getByRole("button", { name: "다른 사진 고르기" }).click();
  // 분석 파일은 한 번 받으면 저장해 두고 다시 받지 않는다.
  const kept = await page.evaluate(async () => {
    const name = (await caches.keys()).find((k) => k.startsWith("harubit2-vision-"));
    return name ? (await (await caches.open(name)).keys()).length : 0;
  });
  if (kept < 3) errors.push(`사진 인식 파일이 저장되지 않음: ${kept}`);
  await page.getByRole("button", { name: "처음으로" }).click();
  await page.getByRole("button", { name: "얼굴로 알아보기" }).click();
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    let calls = 0;
    window.__cameraStreams = [];
    window.__restoreCamera = () => { navigator.mediaDevices.getUserMedia = original; };
    navigator.mediaDevices.getUserMedia = async (...args) => {
      const stream = await original(...args);
      calls++;
      await new Promise((resolve) => setTimeout(resolve, calls === 1 ? 400 : 10));
      window.__cameraStreams.push(stream);
      return stream;
    };
  });
  await page.getByRole("button", { name: "얼굴 사진 찍기" }).click();
  await page.locator("dialog.camera[open]").waitFor();
  // 빠르게 앞·뒤 카메라를 바꿔도 예전 요청이 새 요청을 덮지 않고 모두 꺼져야 한다.
  await page.getByRole("button", { name: "앞·뒤 카메라 바꾸기" }).evaluate((button) => {
    button.onclick?.(new MouseEvent("click"));
    button.onclick?.(new MouseEvent("click"));
  });
  await page.getByText("얼굴을 화면 가운데에 맞춰 주세요").waitFor({ timeout: 60000 });
  const covered = await page.evaluate(() => {
    const tabs = document.getElementById("tabs").getBoundingClientRect();
    return !!document.elementFromPoint(tabs.x + tabs.width / 2, tabs.y + tabs.height / 2)?.closest("dialog.camera");
  });
  if (!covered) errors.push("카메라 화면에서 아래 메뉴가 가려지지 않음");
  await shot("2-camera");
  await page.locator("dialog.camera").getByRole("button", { name: "닫기" }).click();
  const cameraClosed = await page.evaluate(() => {
    window.__restoreCamera();
    return window.__cameraStreams.every((stream) => stream.getTracks().every((track) => track.readyState === "ended"));
  });
  if (!cameraClosed) errors.push("카메라를 닫아도 켜진 영상이 남음");
  await page.getByRole("button", { name: "처음으로" }).first().click();
  await page.getByRole("button", { name: "손금으로 알아보기" }).click();
  await page.locator('input[type="file"][accept="image/*"]').last().setInputFiles({ name: "blank.png", mimeType: "image/png", buffer: blank });
  await must("손을 찾지 못했어요");
  await page.getByRole("button", { name: "다른 사진 고르기" }).click();
  await page.getByRole("button", { name: "처음으로" }).click();
  await page.getByRole("button", { name: "사진 없이 알아보기" }).click();
  await page.getByRole("button", { name: "내 모습 풀어 보기" }).click();
  await must("세 가지를 모두 골라 주세요");
  await page.getByRole("button", { name: "먼저 크게 살펴보고 시작해요" }).click();
  await page.getByRole("button", { name: "말을 먼저 건네는 편이에요" }).click();
  await page.getByRole("button", { name: "다른 길도 다시 살펴봐요" }).click();
  await page.getByRole("button", { name: "내 모습 풀어 보기" }).click();
  await must("따뜻하게 이어 주는 모습");
  await must("기운이 돋보여요");
  const [discoveryImage] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => { navigator.canShare = () => false; })
      .then(() => page.getByRole("button", { name: "그림으로 보내기", exact: true }).click()),
  ]);
  await discoveryImage.saveAs(`${shots}/discovery-card.png`);
  // 다른 화면에 다녀와도 보던 결과가 그대로 있다.
  await tab("오늘");
  await page.locator(".today-hero").waitFor();
  await tab("나");
  await must("따뜻하게 이어 주는 모습");
  await page.getByRole("button", { name: "처음으로" }).first().click();
  await must("지난 결과");
  await page.locator(".past").first().click();
  await must("따뜻하게 이어 주는 모습");
  await page.getByRole("button", { name: "처음으로" }).first().click();
  await tab("운세");
  await page.getByRole("button", { name: "내 사주", exact: true }).click();
  await must("내 만세력");
  await tab("나");
  await noSideScroll("영역 바로가기");

  await tab("운세");
  await page.getByRole("button", { name: "이번 주", exact: true }).click();
  await page.locator(".span-card .cols").waitFor();
  const weekList = page.locator(".week-detail .weeklist");
  if (await weekList.isVisible()) errors.push("주간 날짜 목록이 처음부터 펼쳐져 있음");
  await page.locator(".week-detail > summary").click();
  if (!(await weekList.isVisible())) errors.push("「7일 모두 보기」를 눌러도 목록이 안 보임");
  if ((await page.getByRole("button", { name: /좋은 날 고르기/ }).count()) !== 1) errors.push("주간에 좋은 날 고르기가 없음");
  if (!(await page.getByRole("button", { name: "읽어 주기" }).count())) errors.push("주간에 읽어 주기가 없음");
  await page.getByRole("button", { name: "이번 달", exact: true }).click();
  await must("점수 흐름");
  await must("쉽게 풀면");
  if (!(await page.locator("#app .hero .ring").count())) errors.push("이번 달 전체에 점수 동그라미가 없음");
  if ((await page.locator("#app .area-score").allInnerTexts()).some((t) => t.includes("점"))) errors.push("이번 달 분야에 점수 숫자가 남아 있음");
  await page.getByText("남은 날 중에는").first().waitFor();
  if (await page.getByText("점수 평균은").count()) errors.push("이번 달에 평균 문장이 남아 있음");
  if ((await page.locator("#app details.area.fold:not([open])").count()) !== 6) errors.push("이번 달 분야별 풀이가 접혀 있지 않음");
  await page.locator("#app details.area.fold > summary").first().click();
  if (!(await page.locator("#app details.area.fold[open] .long").first().isVisible())) errors.push("분야별 풀이가 펼쳐지지 않음");
  const monthCells = await page.locator(".mcell").count();
  if (monthCells < 28 || monthCells > 31) errors.push(`이번 달 칸 수가 다름: ${monthCells}`);
  const cellBox = await page.locator(".mcell").first().evaluate((node) => node.getBoundingClientRect().toJSON());
  if (cellBox.width < 32 || cellBox.height < 44) errors.push(`이번 달 칸의 누르는 크기가 작음: ${Math.round(cellBox.width)}×${Math.round(cellBox.height)}px`);
  const cellsCut = await page.locator(".mgrid").evaluate((node) => node.scrollWidth > node.clientWidth + 1);
  if (cellsCut) errors.push("이번 달 달력이 화면 밖으로 잘림");
  const noScore = await page.locator(".mcell b").evaluateAll((nodes) => nodes.filter((n) => !/^\d+$/.test(n.textContent.trim())).length);
  if (noScore) errors.push("이번 달 칸에 점수가 보이지 않는 곳이 있음");
  await page.locator(".mcell").first().click();
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "다음 날", exact: true }).click();
  if ((await page.locator('.mcell[aria-pressed="true"]').count()) !== 1) errors.push("이번 달에서 고른 날이 한 칸이 아님");
  await page.locator(".mgrid").locator("xpath=..").screenshot({ path: `${shots}/3-month-grid.png` });
  await shot("3-reading");
  // 나중에 도착한 칩이 먼저 있던 칩을 밀어내지 않는다.
  await page.locator(".period-nav").getByRole("button", { name: "이번 주", exact: true }).click();
  await page.locator(".best-chip", { hasText: "이번 달" }).waitFor({ timeout: 60000 });
  if (!(await page.locator(".best-chip", { hasText: /이번 주|다음 주/ }).count())) errors.push("「지금 가장 좋은 때」에서 주 칩이 사라짐");
  // 토·일에는 첫 칩이 「다음 주」이고, 누르면 다음 주가 골라진 채 열린다.
  if ([0, 6].includes(new Date().getDay())) {
    await page.locator(".best-chip", { hasText: "다음 주" }).click();
    await page.locator(".week-detail").waitFor();
    if ((await page.locator(".span-cell").nth(2).getAttribute("aria-pressed")) !== "true") errors.push("「다음 주」 칩이 다음 주를 열지 않음");
  }
  // 지난·다음 주와 달: 비교 칸 세 개, 누르면 아래가 바뀐다.
  for (const [unit, tabName, names] of [["week", "이번 주", ["지난주", "이번 주", "다음 주"]], ["month", "이번 달", ["지난달", "이번 달", "다음 달"]]]) {
    await page.locator(".period-nav").getByRole("button", { name: tabName, exact: true }).click();
    await page.locator(".span-cell strong").nth(2).waitFor({ timeout: 60000 });
    const cells = page.locator(".span-cell");
    if ((await cells.nth(1).getAttribute("aria-pressed")) !== "true") errors.push(`${tabName}: 처음에 「이번」이 골라져 있지 않음`);
    await shot(`3-${unit}-compare`);
    for (const at of [0, 2, 1]) {
      await cells.nth(at).click();
      if (unit === "week") await page.locator(".week-detail").waitFor();
      else await must(`${names[at]} 전체`);
      const good = await page.getByRole("button", { name: /좋은 날 고르기/ }).count();
      if (good !== (at === 0 ? 0 : 1)) errors.push(`${names[at]}: 좋은 날 고르기 버튼 수가 다름 ${good}`);
      if (at !== 1) {
        if (await page.getByText("남은 날 중에는").count()) errors.push(`${names[at]}: 「남은 날」 문장이 보임`);
        if (await page.locator(".mcell.today, .mcell.past, .weeklist li.today").count()) errors.push(`${names[at]}: 오늘·지난 날 표시가 남음`);
        if (unit === "week" && (await page.locator(".weeklist li").count()) !== 7) errors.push(`${names[at]}: 날짜가 7개가 아님`);
      }
      await noSideScroll(names[at]);
      await page.screenshot({ path: `${shots}/3-${unit}-${at}.png`, fullPage: true });
    }
  }
  if ((await page.locator(".best-now").count()) !== 1) errors.push("운세 맨 위에 「지금 가장 좋은 때」 줄이 없음");
  else await page.locator(".best-now").screenshot({ path: `${shots}/3-best-now.png` });
  for (const name of ["이번 주", "이번 달", "연도별", "평생", "내 사주"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await noSideScroll(name);
  }
  await must("용어 풀이");
  await must("세 줄로 보는 나");
  await page.getByText("사주의 틀").click();
  await must("태어난 연·월·일·시의 네 기둥");
  await shot("3-saju");

  await tab("좋은 날");
  await must("가족 생신·제사");
  await page.getByRole("button", { name: "손 없는 날" }).click();
  await must("음력 끝자리가");
  await page.getByRole("button", { name: "다음 달" }).click();
  await must("2027년 1월");
  await page.getByRole("button", { name: "계약", exact: true }).waitFor();
  await page.locator(".month .cell").filter({ has: page.locator(".d", { hasText: /^5$/ }) }).click();
  await page.locator(".day-panel", { hasText: "1월 5일" }).waitFor();
  await page.getByRole("button", { name: "자세히 · 날짜 견주기" }).click();
  await page.locator(".sheet[open] .day-detail .fact").first().waitFor();
  await page.getByRole("button", { name: "비교에 담기" }).click();
  await page.locator(".month .cell").filter({ has: page.locator(".d", { hasText: /^7$/ }) }).click();
  await page.getByRole("button", { name: "자세히 · 날짜 견주기" }).click();
  await page.getByRole("button", { name: "비교에 담기" }).click();
  await must("후보 중 가장 좋아요");
  await page.locator(".month").screenshot({ path: `${shots}/4-calendar-grid.png` });
  await shot("4-calendar");
  await page.getByText("＋ 날짜 추가").click();
  await page.getByLabel("이름", { exact: true }).fill("아버님 제사");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await must("2027년 2월 7일");
  const [ics] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /휴대폰 달력에 넣기/ }).click()]);
  await ics.saveAs(`${shots}/days.ics`);
  const events = readFileSync(`${shots}/days.ics`, "utf8").split("BEGIN:VEVENT").length - 1;
  if (events !== 10) errors.push(`달력 파일 일정 수 ${events}`);
  // 넣은 제사는 위의 달력에도 표시되고, 휴일·명절 이름이 함께 보인다.
  await page.getByRole("button", { name: "다음 달" }).click();
  await must("2027년 2월");
  await page.locator(".month .cell .cal-tag.family").or(page.locator(".month .cell[aria-label*='제사']")).first().waitFor();
  if (!(await page.locator(".month .cell.sun[aria-label*='설날 아버님 제사']").count())) errors.push("달력에 설날·제사 표시가 없음");
  await shot("4-calendar-feb");
  await page.getByRole("button", { name: "오늘로" }).click();
  await page.locator(".month .cell.today").waitFor();
  // 오늘 화면의 달력 버튼으로 열고, 닫기로 돌아온다.
  await tab("오늘");
  await page.locator(".top a.cal-link").click();
  await page.locator(".month .cell.today").waitFor();
  if (await page.locator("#tabs").isVisible()) errors.push("달력에서 아래 메뉴가 보임");
  const chipRows = await page.locator('.month [aria-label="목적"] button').evaluateAll((bs) => new Set(bs.map((b) => Math.round(b.getBoundingClientRect().top))).size);
  if (chipRows !== 1) errors.push(`달력 목적 선택이 ${chipRows}줄`);
  // 「전체」를 한 번 더 누르면 「점수만」: 색과 ◎이 빠지고, 달력을 다시 열어도 그대로다.
  // 앞 단계에서 고른 목적이 남아 있을 수 있어 「전체」부터 고른다.
  if ((await page.locator('.month [aria-label="목적"] button').first().getAttribute("aria-pressed")) !== "true") {
    await page.getByRole("button", { name: "전체", exact: true }).click();
    await page.locator('.month [aria-label="목적"] button[aria-pressed="true"]', { hasText: "전체" }).waitFor();
    await page.locator(".month .cell.good").first().waitFor();
  }
  await page.getByRole("button", { name: "전체", exact: true }).click();
  await page.locator(".month.plain").waitFor();
  if (await page.locator(".month .cell em").count()) errors.push("점수만인데 ◎ 표시가 남음");
  // 점수만에서는 모든 날이 점수에 맞는 색으로 칠해진다.
  const wrong = await page.locator(".month.plain .grid .cell").evaluateAll((cells) => cells.filter((c) => {
    const score = Number(c.querySelector("small").textContent);
    return !c.classList.contains(score >= 75 ? "good" : score >= 58 ? "mid" : "care");
  }).length);
  if (wrong) errors.push(`점수만 바탕색이 점수와 다른 날 ${wrong}개`);
  await shot("4-calendar-plain");
  await page.reload();
  await receive();
  await page.locator(".month.plain").waitFor();
  await page.getByRole("button", { name: "손 없는 날" }).click();
  await page.locator(".month:not(.plain) .cell.good").first().waitFor();
  await page.getByRole("button", { name: "전체", exact: true }).click();
  await page.locator(".month:not(.plain) .cell.good").first().waitFor();
  await page.getByRole("button", { name: "전체", exact: true }).click();
  await page.getByRole("button", { name: "점수만", exact: true }).click();
  await page.locator(".month:not(.plain) .cell.good").first().waitFor();
  await page.getByRole("button", { name: "닫기 ✕" }).click();
  await page.locator(".today-hero").waitFor();
  await page.setViewportSize({ width: 320, height: 640 });
  // 글씨 크기는 저장된 값을 바꿔야 화면을 옮겨도 유지된다.
  const setSize = async (size) => {
    const before = await page.evaluate((value) => {
      const saved = JSON.parse(localStorage.getItem("fortune.state.v1"));
      const old = saved.textSize;
      localStorage.setItem("fortune.state.v1", JSON.stringify({ ...saved, textSize: value }));
      return old;
    }, size);
    await page.reload();
    await page.locator(".today-hero").waitFor();
    return before;
  };
  const sizeBefore = await setSize("xlarge");
  await page.locator(".top a.cal-link").click();
  await page.locator(".month .cell.today").waitFor();
  if (await page.evaluate(() => document.documentElement.dataset.size) !== "xlarge") errors.push("달력에서 큰 글씨가 풀림");
  await shot("4-calendar-xlarge");
  // 큰 글씨에서도 첫 화면에 두 주 넘게 보여야 한다.
  const shown = await page.locator(".month .grid .cell").evaluateAll((cs) => cs.filter((c) => c.getBoundingClientRect().bottom + scrollY <= innerHeight).length);
  if (shown < 12) errors.push(`큰 글씨 달력 첫 화면에 보이는 날짜가 ${shown}개뿐`);
  const cut = await page.locator(".month .cell").evaluateAll((cs) => cs.filter((c) => c.scrollWidth > c.clientWidth + 1).length);
  if (cut) errors.push(`큰 글씨 달력 칸 ${cut}개가 잘림`);
  await page.setViewportSize(originalViewport);
  await page.goBack();
  await page.locator(".today-hero").waitFor();
  await setSize(sizeBefore);
  await shot("2-today-calendar-button");
  // 작은 휴대폰의 「아주 크게」에서도 이름이 보이고, 캐릭터는 점수 동그라미와 같은 줄에 있어야 한다.
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => document.documentElement.setAttribute("data-size", "xlarge"));
  const big = await page.evaluate(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    const [ring, mascot] = [box(".today-hero .hero-score > :first-child"), box(".mascot-open")];
    return { who: box("select.who").width, sameRow: mascot.top < ring.bottom && mascot.bottom > ring.top };
  });
  if (big.who < 120) errors.push(`아주 크게에서 이름 칸이 좁음: ${big.who}px`);
  if (!big.sameRow) errors.push("아주 크게에서 캐릭터가 아랫줄로 밀림");
  await shot("2-today-xlarge-head");
  await page.evaluate(() => document.documentElement.removeAttribute("data-size"));
  await page.setViewportSize(originalViewport);
  await tab("오늘");
  if (await page.locator(".newyear-strip").count()) {
    await page.locator(".newyear-strip .strip-go").click();
    await page.locator(".year-lore").first().waitFor();
    await must("띠의 해는 입춘 무렵부터 바뀌어요");
    await must("달마다 자세히");
  }

  await tab("재미");
  await must("내 띠");
  await page.locator(".zodiac-hero img").waitFor();
  await page.locator(".zodiac-hero img").evaluate((img) => img.decode());
  if (!(await page.locator(".zodiac-hero img").evaluate((img) => img.complete && img.naturalWidth > 0)))
    errors.push("내 띠 그림이 보이지 않음");
  if (await page.locator(".zodiac-hero").evaluate((el) => el.getBoundingClientRect().height) > 110)
    errors.push("내 띠 상단이 지나치게 높음");
  const funMenuLabels = await page.locator('[aria-label="재미 메뉴"] button').allTextContents();
  if (funMenuLabels.join("|") !== "띠·삼재|꿈해몽|궁합|타로") errors.push(`재미 메뉴 순서가 다름: ${funMenuLabels.join(",")}`);
  await page.getByRole("button", { name: "열두 띠", exact: true }).click();
  await must("쥐띠");
  await page.getByText("열두 띠와 띠 관계 알아보기").click();
  await must("동물들이 달리기 시합");
  await page.getByText("열두 띠와 띠 관계 알아보기").click();
  const animals = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
  const zodiacItems = page.locator(".zodiac-item");
  if (await zodiacItems.count() !== 12) errors.push("열두 띠 목록이 완전하지 않음");
  if ((await zodiacItems.locator("summary img").evaluateAll((images) => new Set(images.map((img) => img.src)).size)) !== 12)
    errors.push("열두 띠가 서로 다른 그림을 쓰지 않음");
  for (let i = 0; i < animals.length; i++) {
    const item = zodiacItems.nth(i);
    await item.locator("summary").click();
    const story = item.locator(".zodiac-story");
    await story.locator("img").evaluate((img) => img.decode());
    if (!(await story.innerText()).includes(`${animals[i]}띠 이야기`) ||
        !(await story.locator("img").evaluate((img) => img.complete && img.naturalWidth > 0)))
      errors.push(`${animals[i]}띠 이야기나 그림이 없음`);
    if (i === 0) {
      await story.scrollIntoViewIfNeeded();
      await shot("5-zodiac-story");
      const size = await page.evaluate(() => {
        const old = document.documentElement.dataset.size;
        document.documentElement.dataset.size = "xlarge";
        return old;
      });
      await noSideScroll("큰 글씨 띠 이야기");
      await page.evaluate((old) => { document.documentElement.dataset.size = old; }, size);
    }
    const relationships = await item.locator(".zodiac-relations").innerText();
    if (!relationships.includes("잘 어울리는 띠") || !relationships.includes(`${animals[(i + 6) % 12]}띠`))
      errors.push(`${animals[i]}띠의 관계 설명이 잘못됨`);
    await item.locator("summary").click();
  }
  await noSideScroll("열두 띠");
  await page.getByRole("button", { name: "삼재 확인", exact: true }).click();
  await must("누구의 삼재를 볼까요?");
  await page.getByRole("button", { name: "타로", exact: true }).click();
  await page.locator(".deck").waitFor();
  await page.locator(".deck").scrollIntoViewIfNeeded();
  await shot("5-tarot-back");
  const drawCards = async (count) => {
    await page.getByRole("button", { name: "카드 고르기" }).click();
    for (let n = 1; n <= count; n++) await page.getByRole("button", { name: `${n}번째 카드`, exact: true }).click();
  };
  await drawCards(1);
  await must("카드의 말");
  if ((await page.locator(".flip .spark-spot").count()) !== 1) errors.push("타로 상징 빛이 없음");
  await page.locator(".flip").first().scrollIntoViewIfNeeded();
  await shot("5-tarot");
  await page.getByRole("button", { name: "건강", exact: true }).click();
  await page.getByRole("button", { name: /세 장/ }).click();
  await drawCards(3);
  await must("미래");
  const spread = page.locator(".tarot-spread");
  if ((await spread.locator(".flip").count()) !== 3) errors.push("세 장 타로 카드가 한꺼번에 세 장 나오지 않음");
  const spreadRows = await spread.locator(".flip").evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
  if (new Set(spreadRows).size !== 1) errors.push("세 장 타로 카드가 위에서 나란히 놓이지 않음");
  if ((await page.locator(".position-detail").count()) !== 3) errors.push("세 장 타로 풀이가 각각 나오지 않음");
  await spread.locator(".tarot-spread-item").nth(1).click();
  await page.locator("#tarot-현재").waitFor();
  try {
    await page.waitForFunction(() => document.querySelector("#tarot-현재").getBoundingClientRect().top < innerHeight, null, { timeout: 3000 });
  } catch {
    errors.push("타로 카드를 눌러 해당 풀이로 이동하지 않음");
  }
  await noSideScroll("세 장 타로");
  await shot("5-tarot-three");
  await page.getByRole("button", { name: "띠·삼재" }).click();
  await must("쥐띠");
  await tab("운세");
  await page.getByRole("button", { name: "연도별", exact: true }).click();
  await must("달마다 자세히");
  if (!(await page.locator("#app .hero .ring").count())) errors.push("연도별 전체에 점수 동그라미가 없음");
  if ((await page.locator("#app details.area .area-score").allInnerTexts()).some((t) => t.includes("점"))) errors.push("연도별 분야에 점수 숫자가 남아 있음");
  // 해를 넘기면 그 해의 총평이 나온다.
  const shownYear = Number((await page.locator(".month-nav strong").innerText()).slice(0, 4));
  await page.getByRole("button", { name: "이전 해", exact: true }).click();
  await must(`${shownYear - 1}년 총평`);
  await page.getByRole("button", { name: "다음 해", exact: true }).click();
  await must(`${shownYear}년 총평`);
  await page.getByText(/^1월 ·/).click();
  await must("분야별 좋은 달");
  if ((await page.locator(".month-report[open] .month-area").count()) !== 6) errors.push("1월에 분야별 풀이 6개가 없음");
  await page.locator(".month-report[open]").scrollIntoViewIfNeeded();
  await shot("9-newyear-month");
  const [poster] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => {
      navigator.canShare = () => false;
      const original = CanvasRenderingContext2D.prototype.fillText;
      window.__yearText = [];
      CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
        window.__yearText.push({ text, x, y });
        return original.call(this, text, x, y, ...rest);
      };
      window.__restoreYearText = () => { CanvasRenderingContext2D.prototype.fillText = original; };
    })
      .then(() => page.getByRole("button", { name: "한 장 그림으로 보내기" }).click()),
  ]);
  const expectedLore = await page.locator(".year-lore strong").first().innerText();
  const yearText = await page.evaluate(() => { window.__restoreYearText(); return window.__yearText; });
  if (!yearText.some((item) => item.text === expectedLore && item.y > 95 && item.y < 240))
    errors.push(`신년 공유 그림에 해의 색과 띠가 없음: ${expectedLore}`);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { configurable: true, value: async (data) => { window.__sharedYear = data.text; } });
  });
  await page.getByRole("button", { name: "가족에게 보내기" }).click();
  if (!(await page.evaluate(() => window.__sharedYear)).includes(expectedLore)) errors.push("신년 공유 글에 해의 색과 띠가 없음");
  await page.evaluate(() => { delete navigator.share; });
  await poster.saveAs(`${shots}/year-card.png`);
  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: `${shots}/year-report.pdf`, format: "A4", printBackground: true });
  await page.emulateMedia({ media: "screen" });
  await noSideScroll("연도별");
  await page.getByRole("button", { name: "두 해 비교" }).click();
  await must("달마다 점수");
  if ((await page.locator(".vs .card").count()) !== 2) errors.push("두 해가 나란히 나오지 않음");
  if ((await page.locator(".vs .card .ring").count()) !== 2) errors.push("두 해 비교에 총점이 없음");
  await must("총점:");
  if (!/\d+점 → \d+점/.test(await page.locator(".vs-area > summary .vs-points").first().innerText())) errors.push("두 해 비교 분야 칸에 점수가 없음");
  await must("총운 비교");
  await must("무엇이 달라지나요");
  if ((await page.locator(".vs-area").count()) !== 6) errors.push("두 해 비교에 분야 칸 6개가 없음");
  await page.locator(".vs-area > summary").first().click();
  if (!(await page.locator(".vs-area[open] .vs-year").first().isVisible())) errors.push("두 해 비교 분야 칸이 펼쳐지지 않음");
  await noSideScroll("두 해 비교");
  await shot("9-year-compare");
  await page.getByLabel("두 번째 해").selectOption(await page.getByLabel("첫 번째 해").inputValue());
  await must("서로 다른 두 해를 골라 주세요");
  await page.getByRole("button", { name: "한 해씩" }).click();
  await tab("재미");
  await page.getByRole("button", { name: "궁합", exact: true }).click();
  await must("가족을 한 분 더");

  // 혼자일 때 가족 화면은 안내를 보여준다.
  await tab("가족");
  await must("가족을 넣으면 보여요");
  await shot("10-family-empty");
  if (await page.getByRole("button", { name: /^가족 추가/ }).count() !== 1) errors.push("혼자일 때 가족 추가 버튼이 하나가 아님");
  const familyAppearance = await page.getByRole("button", { name: "가족 추가하기" }).evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.backgroundColor, style.color, style.borderRadius];
  });
  if (familyAppearance.join("|") !== primaryAppearance.join("|"))
    errors.push("가족 추가 버튼의 색상이나 모양이 기본 버튼과 다름");

  // 가족 추가 → 궁합, 오늘 화면에서 바꾸기
  await tab("설정");
  const swipeSetting = page.locator("details.row", { hasText: "손짓 움직임" });
  await swipeSetting.locator("summary").click();
  await swipeSetting.getByRole("button", { name: "빠르게", exact: true }).click();
  if (await page.evaluate(() => JSON.parse(localStorage.getItem("fortune.state.v1")).swipeSensitivity) !== "quick")
    errors.push("손짓 민감도가 저장되지 않음");
  const beforeFamilyId = await page.evaluate(() => JSON.parse(localStorage.getItem("fortune.state.v1")).activeId);
  await page.getByRole("button", { name: "＋ 가족 추가" }).click();
  await page.getByRole("heading", { name: "가족을 알려주세요" }).waitFor();
  const lightContrast = await buttonContrast(page.getByRole("button", { name: "다음: 생년월일" }));
  if (lightContrast < 4.5) errors.push(`밝은 설정 화면의 다음 버튼 명암비 부족: ${lightContrast.toFixed(2)}`);
  await page.getByLabel("이름 또는 별명").fill("영수");
  await page.getByRole("button", { name: "다음: 생년월일" }).click();
  await page.getByRole("button", { name: "다음: 선택 정보" }).click();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "fortune.state.v1") throw new DOMException("저장 실패", "QuotaExceededError");
      return original.call(this, key, value);
    };
    window.__restoreStorage = () => { Storage.prototype.setItem = original; };
  });
  await page.getByRole("button", { name: "저장하기" }).click();
  await must("저장 공간이 부족해");
  if (await page.getByRole("button", { name: "저장하기" }).isDisabled())
    errors.push("저장 실패 뒤 다시 시도할 수 없음");
  if (await page.evaluate(() => JSON.parse(localStorage.getItem("fortune.state.v1")).profiles.length) !== 1)
    errors.push("저장에 실패했는데 가족이 추가됨");
  await page.evaluate(() => window.__restoreStorage());
  await page.getByRole("button", { name: "저장하기" }).click();
  await must("영수");
  if (await page.evaluate(() => JSON.parse(localStorage.getItem("fortune.state.v1")).activeId) !== beforeFamilyId)
    errors.push("가족 추가 뒤 보던 사람이 바뀜");
  await tab("재미");
  const matchAppearance = await page.getByRole("button", { name: "궁합 보기" }).evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.backgroundColor, style.color, style.borderRadius];
  });
  if (matchAppearance.join("|") !== primaryAppearance.join("|"))
    errors.push("궁합 보기 버튼의 색상이나 모양이 기본 버튼과 다름");
  await page.getByRole("button", { name: "궁합 보기" }).click();
  await must("궁합 한눈에");
  await must("잘 맞는 점");
  await must("서로 배려할 점");
  await page.locator(".match-person img").evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  if ((await page.locator(".match-person img").count()) !== 2 ||
      !(await page.locator(".match-person img").evaluateAll((images) => images.every((img) => img.complete && img.naturalWidth > 0))))
    errors.push("두 사람의 띠 그림이 보이지 않음");
  await page.locator(".match-pair").scrollIntoViewIfNeeded();
  await shot("8-match-summary");
  const matchSize = await page.evaluate(() => {
    const old = document.documentElement.dataset.size;
    document.documentElement.dataset.size = "xlarge";
    return old;
  });
  await noSideScroll("큰 글씨 궁합");
  await page.evaluate((old) => { document.documentElement.dataset.size = old; }, matchSize);
  if (await page.locator(".match-details").evaluate((details) => details.open))
    errors.push("궁합 자세한 풀이가 처음부터 펼쳐짐");
  await page.getByText("궁합 자세히 보기").click();
  await must("두 분의 사이");
  await must("주의할 점");
  await must("띠로 보는 관계");
  await must("함께하면 좋은 일");
  await noSideScroll("궁합");
  await shot("8-match");
  const saveImage = async (name, file) => {
    await page.evaluate(() => { navigator.canShare = () => false; });
    const [got] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
    await got.saveAs(`${shots}/${file}`);
    return got;
  };
  await saveImage("궁합 결과 그림으로 보내기", "match-card.png");
  await page.evaluate(() => {
    const original = Worker.prototype.postMessage;
    window.__matchSettled = new Promise((resolve) => {
      Worker.prototype.postMessage = function (message, ...args) {
        if (message.name !== "match") return original.call(this, message, ...args);
        Worker.prototype.postMessage = original;
        const worker = this;
        const onMessage = (event) => {
          if (event.data.id !== message.id) return;
          worker.removeEventListener("message", onMessage);
          resolve();
        };
        worker.addEventListener("message", onMessage);
        setTimeout(() => original.call(worker, message, ...args), 500);
      };
    });
  });
  await page.getByRole("button", { name: "궁합 보기" }).click();
  await page.getByLabel("첫 번째", { exact: true }).selectOption(await page.getByLabel("두 번째", { exact: true }).inputValue());
  await page.evaluate(() => window.__matchSettled);
  if (await page.locator(".fun-match .hero").count()) errors.push("대상을 바꾼 뒤 이전 궁합 결과가 다시 표시됨");
  await page.getByRole("button", { name: "띠·삼재" }).click();
  await page.getByRole("button", { name: "삼재 확인", exact: true }).click();
  await page.getByLabel("가족 또는 띠").evaluate((select) => {
    select.value = [...select.options].find((option) => option.textContent === "영수 · 가족").value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    select.value = "animal:용";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.getByRole("heading", { name: "용띠의 삼재" }).waitFor();
  await page.waitForTimeout(500);
  if (!(await page.getByRole("heading", { name: "용띠의 삼재" }).count()))
    errors.push("빠르게 대상을 바꾸면 이전 삼재 결과가 표시됨");

  // 꿈해몽
  await page.getByRole("button", { name: "꿈해몽", exact: true }).click();
  if (await page.getByLabel("꿈 검색").getAttribute("placeholder") !== "예: 돼지" ||
      !(await page.getByText("꿈에 나온 것 또는 상황을 적어 보세요.").isVisible()))
    errors.push("꿈 검색의 짧은 예시 또는 안내가 없음");
  if (await page.locator(".dream-popular").evaluate((node) => node.open))
    errors.push("많이 찾는 꿈 목록이 처음부터 펼쳐져 있음");
  const dreamSearchHeight = await page.getByRole("heading", { name: "어떤 꿈을 꾸셨어요?" }).locator("..").evaluate((node) => node.getBoundingClientRect().height);
  if (dreamSearchHeight > 340) errors.push(`꿈 검색 영역이 너무 높음: ${dreamSearchHeight}px`);
  await shot("11-dream-search");
  await page.getByLabel("꿈 검색").fill("돼지 꿈");
  await must("재물이 들어오는 꿈");
  await must("상황에 따라");
  await page.getByLabel("꿈 검색").fill("강아지가 나오는 꿈");
  await page.locator(".dream").first().getByText("개 꿈", { exact: false }).waitFor();
  await page.getByLabel("꿈 검색").fill("뱀에게물리는꿈");
  await page.locator(".dream").first().getByText("뱀에게 물리는 꿈", { exact: false }).waitFor();
  await page.getByLabel("꿈 검색").fill("큰 뱀 꿈");
  await page.locator(".dream").getByText("뱀 꿈", { exact: false }).first().waitFor();
  await page.getByLabel("꿈 검색").fill("뱀이 나오는 꿈");
  await page.locator(".dream").getByText("뱀 꿈", { exact: false }).first().waitFor();
  await page.getByLabel("꿈 검색").fill("비행기 꿈");
  if (await page.locator(".dream summary").getByText(/^비 꿈/).count())
    errors.push("비행기 검색에 관련 없는 비 꿈이 표시됨");
  await page.getByLabel("꿈 검색").fill("이빨 빠지는 꿈");
  await must("가족의 건강이나 나쁜 일을 예고한다는 근거는 없어요");
  await page.getByLabel("꿈 검색").fill("없는말");
  await must("찾는 꿈이 없어요");
  await page.locator(".dream-popular summary").click();
  await page.getByRole("button", { name: "뱀", exact: true }).click();
  await must("뱀 꿈");
  if (await page.locator(".dream-popular").evaluate((node) => node.open))
    errors.push("자주 찾는 꿈을 고른 뒤 목록이 닫히지 않음");
  const dreamTopics = page.getByRole("group", { name: "꿈 주제" });
  await dreamTopics.getByRole("button", { name: "전체", exact: true }).click();
  const allDreams = await page.locator(".dream summary").allTextContents();
  if (allDreams.length < 85 || new Set(allDreams).size !== allDreams.length)
    errors.push(`꿈 목록이 부족하거나 중복됨: ${allDreams.length}가지`);
  const groupedDreams = [];
  for (const topic of ["동물", "사람·가족", "자연", "생활·물건", "꿈속 상황"]) {
    await dreamTopics.getByRole("button", { name: topic, exact: true }).click();
    const dreams = await page.locator(".dream summary").allTextContents();
    if (!dreams.length) errors.push(`${topic} 꿈이 표시되지 않음`);
    groupedDreams.push(...dreams);
  }
  if (groupedDreams.length !== allDreams.length || new Set(groupedDreams).size !== allDreams.length ||
      allDreams.some((dream) => !groupedDreams.includes(dream)))
    errors.push("꿈 주제별 목록이 전체 꿈과 일치하지 않음");
  await dreamTopics.getByRole("button", { name: "동물", exact: true }).click();
  await page.locator(".dream").first().locator("summary").click();
  await page.locator(".dream[open] .dream-detail").first().waitFor();
  await noSideScroll("꿈해몽");
  await shot("11-dream");

  // 인생 그래프
  await tab("운세");
  await page.getByRole("button", { name: "평생", exact: true }).click();
  await must("나의 인생 그래프");
  await page.locator(".age-chip").nth(2).click();
  await shot("12-life");
  await saveImage("인생 그래프 그림으로 보내기", "life-card.png");

  // 관심 분야를 고르면 맨 앞에 온다.
  await tab("오늘");
  await page.locator(".areas-card").click();
  await page.getByRole("button", { name: "관심 분야 고르기" }).click();
  await page.locator(".sheet").getByRole("button", { name: "친구", exact: true }).click();
  await page.locator(".areas-card").click();
  await page.getByRole("button", { name: "관심: 친구" }).waitFor();
  if (!(await page.locator(".area-row").first().innerText()).includes("친구")) errors.push("관심 분야가 맨 앞이 아님");
  await page.getByRole("button", { name: "닫기" }).click();
  if (!(await page.locator(".areas-card .area-mini").first().innerText()).includes("친구")) errors.push("관심 분야가 첫 화면 막대의 맨 앞이 아님");

  // 아침 알림
  await tab("설정");
  // 약관·개인정보와 사용 기록
  await page.locator("details.row", { hasText: "앱 정보·개인정보" }).locator("summary").click();
  await page.getByRole("button", { name: "개인정보 처리방침" }).click();
  await must("무엇을 어디에 저장하나요");
  await page.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: "이용약관·오픈소스" }).click();
  await must("참고용 안내");
  await page.getByRole("button", { name: "닫기" }).click();
  await page.locator("details.row", { hasText: "앱 사용 기록" }).locator("summary").click();
  await must("많이 본 화면: 오늘");
  // 카카오 공유 미리보기 그림 확인 (앱 알려주기 → 카카오톡으로 보내기)
  await page.locator("details.row", { hasText: "앱 알려주기" }).locator("summary").click();
  const preview = await page.evaluate(async () => {
    const image = new Image();
    const loaded = new Promise((done) => {
      image.onload = () => done({ width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => done({ width: 0, height: 0 });
    });
    image.src = "./share-v3.png";
    window.Kakao = {
      init() {},
      isInitialized: () => true,
      Share: { sendDefault: (sent) => { window.__kakaoSent = sent; } },
    };
    return loaded;
  });
  if (preview.width !== 800 || preview.height !== 400) errors.push(`카카오 미리보기 그림 크기 ${preview.width}×${preview.height}`);
  await page.getByRole("button", { name: "카카오톡으로 보내기" }).click();
  const kakao = await page.evaluate(() => window.__kakaoSent);
  if (kakao?.content?.imageUrl !== new URL("./share-v3.png", url).href || kakao?.content?.imageWidth !== 800 || kakao?.content?.imageHeight !== 400)
    errors.push("카카오 미리보기 그림 주소나 크기가 다름");
  const iconOk = await page.evaluate(() => new Promise((done) => {
    const image = new Image();
    image.onload = () => done(image.naturalWidth > 0);
    image.onerror = () => done(false);
    image.src = "./icon.svg";
  }));
  if (!iconOk) errors.push("icon.svg를 열 수 없음");
  await page.getByRole("button", { name: "매일 아침 알림 받기" }).click();
  await shot("13-reminder");
  const daily = await saveImage("휴대폰 달력에 넣기", "daily.ics");
  if (!readFileSync(`${shots}/daily.ics`, "utf8").includes("RRULE:FREQ=DAILY")) errors.push(`아침 알림 파일 ${daily.suggestedFilename()}`);
  await tab("가족");
  await must("모두에게 좋은 날");
  if ((await page.locator(".members li").count()) !== 2) errors.push("가족 목록이 2명이 아님");
  if ((await page.locator(".members .family-flow").count()) !== 2) errors.push("가족별 이번 달·다음 달 점수가 없음");
  for (const flow of await page.locator(".members .family-flow").allInnerTexts()) {
    const level = "(좋음|보통|조심)";
    if (!new RegExp(`^이번 달 ${level} → 다음 달 ${level}$`).test(flow)) errors.push(`가족 달 흐름 표시가 다름: ${flow}`);
  }
  if ((await page.locator(".members").getByText("앞으로 30일 좋은 날:", { exact: false }).count()) !== 2)
    errors.push("가족별 좋은 날이 없음");
  if ((await page.locator(".map-cell").count()) !== 24) errors.push("가족 지도 칸이 24개가 아님");
  await shot("10-family");
  await page.locator(".map-cell").first().click();
  await must("님의 1월:");
  await page.locator(".map").scrollIntoViewIfNeeded();
  await shot("10-family-map");
  const [familyImage] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => { navigator.canShare = () => false; })
      .then(() => page.getByRole("button", { name: "지도를 그림으로 보내기" }).click()),
  ]);
  await familyImage.saveAs(`${shots}/family-card.png`);
  const familyViewer = await page.evaluate(() => JSON.parse(localStorage.getItem("fortune.state.v1")).activeId);
  await page.getByRole("button", { name: "가족 추가", exact: true }).click();
  await page.getByLabel("이름 또는 별명").fill("민수");
  await page.getByRole("button", { name: "다음: 생년월일" }).click();
  await page.getByRole("button", { name: "다음: 선택 정보" }).click();
  await page.getByRole("button", { name: "저장하기" }).click();
  await page.getByText("민수", { exact: true }).first().waitFor({ timeout: 60000 });
  if (await page.evaluate(() => JSON.parse(localStorage.getItem("fortune.state.v1")).activeId) !== familyViewer)
    errors.push("가족 탭에서 추가한 뒤 보던 사람이 바뀜");
  let addedFamily = page.locator(".family-manage details.row", { hasText: "민수" });
  await addedFamily.locator("summary").click();
  await addedFamily.getByRole("button", { name: "고치기" }).click();
  await page.getByLabel("이름 또는 별명").fill("민준");
  await page.getByRole("button", { name: "저장하기" }).click();
  addedFamily = page.locator(".family-manage details.row", { hasText: "민준" });
  await addedFamily.locator("summary").click();
  if (await page.evaluate(() => JSON.parse(localStorage.getItem("fortune.state.v1")).activeId) !== familyViewer)
    errors.push("가족 수정 뒤 보던 사람이 바뀜");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "fortune.state.v1") throw new DOMException("저장 실패", "QuotaExceededError");
      return original.call(this, key, value);
    };
    window.__restoreStorage = () => { Storage.prototype.setItem = original; };
  });
  await addedFamily.getByRole("button", { name: "지우기" }).click();
  await must("저장 공간이 부족해");
  if (!(await addedFamily.count()) || !(await page.evaluate(() => JSON.parse(localStorage.getItem("fortune.state.v1")).profiles.some((p) => p.name === "민준"))))
    errors.push("삭제 저장 실패 뒤 가족이 사라짐");
  await page.evaluate(() => window.__restoreStorage());
  const [confirmation] = await Promise.all([page.waitForEvent("dialog"), addedFamily.getByRole("button", { name: "지우기" }).click()]);
  if (!confirmation.message().includes("일기") || !confirmation.message().includes("관상"))
    errors.push("가족 삭제 시 함께 지워지는 기록 안내가 없음");
  await addedFamily.waitFor({ state: "detached" });
  if (await page.evaluate(() => JSON.parse(localStorage.getItem("fortune.state.v1")).profiles.some((p) => p.name === "민준")))
    errors.push("가족 탭에서 삭제한 가족이 저장소에 남음");
  await tab("오늘");
  await page.getByLabel("누구의 운세").selectOption({ label: "순자님" });
  await page.locator(".today-hero", { hasText: "순자님" }).waitFor({ timeout: 60000 });
  await page.getByRole("button", { name: "이번 주 흐름" }).click();
  await must("가족 한눈에");
  await page.getByRole("button", { name: "닫기" }).click();
  await must("오늘 안부 보내기");
  const [image] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => { navigator.canShare = () => false; })
      .then(() => page.getByRole("button", { name: "가족에게 보내기", exact: true }).first().click())
      .then(() => page.getByRole("button", { name: "그림으로 보내기", exact: true }).click()),
  ]);
  await image.saveAs(`${shots}/card.png`);

  // 관상·손금 결과를 가득(8개) 채워도 백업 파일을 다시 가져올 수 있어야 한다.
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("fortune.state.v1"));
    s.discoveries[s.profiles[0].id] = Array.from({ length: 8 }, (_, i) => ({ id: `full${i}`, kind: "quiz", title: "결과", text: "글", date: "2026-01-01" }));
    localStorage.setItem("fortune.state.v1", JSON.stringify(s));
  });
  await page.reload();
  // 백업 → 가져오기, 엉뚱한 파일 거절
  await tab("설정");
  await page.getByText("백업·옮기기").click();
  const [backup] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "파일로 저장" }).click()]);
  await backup.saveAs(`${shots}/backup.json`);
  const input = page.locator('input[type="file"]');
  await input.setInputFiles(`${shots}/backup.json`);
  await must("가족 2명, 날짜 1개를 가져왔어요.");
  await page.locator('input[type="file"]').setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"app":"x"}') });
  await must("백업 파일이 아니에요");
  await page.locator('input[type="file"]').setInputFiles({ name: "large.json", mimeType: "application/json", buffer: Buffer.alloc(2_000_001, "x") });
  await must("2MB보다 작은 파일");
  const unsafe = { app: "harubit", profiles: [{ id: "__proto__", name: "위험", calendar: "solar", leap: false, year: 1980, month: 1, day: 1, hour: null, minute: 0, gender: "여", city: "서울" }], anniversaries: [] };
  await page.locator('input[type="file"]').setInputFiles({ name: "unsafe.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(unsafe)) });
  await must("백업 파일이 아니에요");

  // 계산이 안 되는 정보(없는 음력 날짜)가 섞여 들어와도 다른 가족의 오늘 화면은 열린다.
  const broken = { id: "bad", name: "없는날", calendar: "lunar", leap: false, year: 1981, month: 1, day: 30, hour: null, minute: 0, gender: "여", city: "서울" };
  await page.locator('input[type="file"]').setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "harubit", profiles: [broken], anniversaries: [] })) });
  await must("없는날님의 정보를 확인해 주세요");

  await tab("설정");
  await page.getByRole("button", { name: "처음 화면 보기" }).click();
  // 한 번 써 본 사람이면 저장해 둔 캐릭터와 이름으로 바로 인사한다.
  await page.locator(".landing img.landing-hero-img").waitFor();
  await must("어서 오세요");
  await page.locator(".recommended-tab").waitFor();
  const holdBox = await page.locator(".light-hold").boundingBox();
  if (holdBox.height < 44 || holdBox.height > 60) errors.push(`빛 받기 버튼 높이 ${holdBox.height}`);
  await receive();
  await page.locator(".today-hero").waitFor();

  await tab("오늘");
  await must("내 운세 더 알아보기");
  await page.screenshot({ path: `${shots}/2-today-simple-full.png`, fullPage: true });

  // 설정에서 「이전 화면」을 고르면 누르는 즉시 오늘 화면으로 간다.
  await tab("설정");
  await page.getByText("처음 화면 모양").click();
  await page.getByRole("button", { name: "이전 화면" }).click();
  await tab("오늘");
  await page.reload();
  await page.getByRole("button", { name: "빛 받기" }).click();
  await page.locator(".today-hero").waitFor({ timeout: 60000 });
  if (await page.locator(".light-card").count()) errors.push("이전 화면인데 카드가 나옴");
  await tab("설정");
  await page.getByText("처음 화면 모양").click();
  await page.getByRole("button", { name: "빛 받기 카드" }).click();

  await tab("설정");
  await page.getByRole("button", { name: "아주 크게" }).click();
  await page.getByText("화면 색").click();
  await page.getByRole("button", { name: "어둡게" }).click();
  await page.getByRole("button", { name: "＋ 가족 추가" }).click();
  const darkContrast = await buttonContrast(page.getByRole("button", { name: "다음: 생년월일" }));
  if (darkContrast < 4.5) errors.push(`어두운 설정 화면의 다음 버튼 명암비 부족: ${darkContrast.toFixed(2)}`);
  await page.getByRole("button", { name: "돌아가기", exact: true }).click();
  await shot("6-settings");
  for (const name of ["오늘", "운세", "나", "재미"]) {
    await tab(name);
    await page.waitForFunction(() => !document.querySelector(".loading"));
    await noSideScroll(`아주 크게 ${name}`);
    await shot(`7-xlarge-dark-${name}`);
  }

  // 예전 기본값(자세히)이 저장된 휴대폰도 같은 화면으로 열린다.
  // 화면을 옮기면 앱이 지금 상태를 다시 저장하므로, 먼저 옮기고 나서 예전 저장값을 넣는다.
  await page.goto(url + "#today");
  await page.waitForFunction(() => !document.querySelector(".loading"));
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("fortune.state.v1"));
    s.depth = "full";
    delete s.shortToday;
    s.theme = "dark";
    delete s.brightOnce;
    localStorage.setItem("fortune.state.v1", JSON.stringify(s));
  });
  await page.reload();
  // 저장돼 있던 「어둡게」는 업데이트 뒤 한 번 「밝게」로 돌아온다.
  if (await page.evaluate(() => document.documentElement.dataset.theme) !== "light")
    errors.push("예전 화면 색이 「밝게」로 돌아오지 않음");
  await receive();
  await page.locator(".areas-card").waitFor({ timeout: 60000 });

  // 360px보다 좁은 휴대폰
  await page.setViewportSize({ width: 320, height: 640 });
  await noSideScroll("320px");
  await tab("가족");
  await must("가족 관리");
  await noSideScroll("320px 가족 관리");
  await tab("오늘");
  await page.locator(".today-hero").waitFor();

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  t = Date.now();
  await page.goto(url + "#today");
  await page.reload();
  // 다시 열면 늘 시작 화면부터 나온다 (써 본 적 있으면 캐릭터와 이름으로 인사).
  await page.locator(".landing .light-card").waitFor({ timeout: 60000 });
  await receive();
  await page.locator(".today-hero", { hasText: "순자님" }).waitFor({ timeout: 60000 });
  console.log(`오프라인 다시 열기 ${Date.now() - t}ms`);
  await tab("재미");
  await page.getByRole("button", { name: "띠·삼재" }).click();
  await page.getByRole("button", { name: "열두 띠", exact: true }).click();
  const offlinePictures = await page.locator(".zodiac-item summary img").evaluateAll(async (images) =>
    Promise.all(images.map(async (img) => !!(await caches.match(img.src)))));
  if (offlinePictures.length !== 12 || offlinePictures.some((cached) => !cached))
    errors.push("오프라인 저장소에 열두 띠 그림이 모두 없음");
  await page.locator(".zodiac-item").last().locator("summary").click();
  await page.locator(".zodiac-item").last().locator(".zodiac-story img").evaluate((img) => img.decode());
  if (!(await page.locator(".zodiac-item").last().locator(".zodiac-story img").evaluate((img) => img.complete && img.naturalWidth > 0)))
    errors.push("오프라인에서 띠 그림을 볼 수 없음");
  await page.getByRole("button", { name: "꿈해몽", exact: true }).click();
  await page.getByLabel("꿈 검색").fill("무지개 꿈");
  await must("비가 갠 뒤의 풍경");

  await tab("설정");
  for (let i = 0; i < 2; i++) {
    await page.locator(".settings-family details.row summary").first().click();
    await page.getByRole("button", { name: "지우기" }).first().click();
  }
  await must("나를 알려주세요");

  // 저장 자료가 문법은 맞지만 배열 자리가 잘못돼도 앱은 기본 화면에서 다시 시작해야 한다.
  await page.evaluate(() => {
    localStorage.setItem("fortune.state.v1", JSON.stringify({
      profiles: null,
      anniversaries: {},
      diary: [],
      discoveries: [],
      draws: null,
    }));
  });
  await page.reload();
  await page.getByRole("button", { name: "빛 받기" }).click();
  await page.getByRole("button", { name: "알려주기" }).click();
  await must("나를 알려주세요");
} catch (e) {
  errors.push(e.message);
  await page.screenshot({ path: `${shots}/failure.png` });
}
await browser.close();
await new Promise((r) => server.httpServer.close(r));
if (!errors.length && !reopened) errors.push("같은 날 다시 열었을 때 카드가 바로 나오지 않음");
console.log(errors.length ? `실패:\n${errors.join("\n")}` : "통과");
process.exit(errors.length ? 1 : 0);
