// 빌드 결과(dist)를 휴대폰 크기의 Edge에서 처음 사용 → 화면 5개 → 오프라인까지 확인. 먼저 npm run build.
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, devices } from "playwright";
import { preview } from "vite";

const shots = process.argv[2] ?? "test-results";
mkdirSync(shots, { recursive: true });
const server = await preview({ preview: { port: 4319, strictPort: true } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: "msedge" });
const context = await browser.newContext({ ...devices["Galaxy S9+"], locale: "ko-KR", timezoneId: "Asia/Seoul", reducedMotion: "reduce" });
const page = await context.newPage();
const errors = [];
// 탭 아이콘 요청은 화면을 옮길 때 브라우저가 스스로 취소하기도 한다. 아이콘이 열리는지는 아래에서 따로 확인한다.
page.on("requestfailed", (r) => r.url().endsWith("/icon.svg") && r.failure()?.errorText === "net::ERR_ABORTED" || errors.push(`요청 실패 ${r.url()} ${r.failure()?.errorText}`));
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("dialog", (d) => d.accept());

const must = async (text) => page.getByText(text).first().waitFor({ timeout: 60000 });
const noSideScroll = async (where) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (over > 0) errors.push(`${where}: 가로 넘침 ${over}px`);
};
const shot = async (name) => {
  await noSideScroll(name);
  await page.screenshot({ path: `${shots}/${name}.png` });
};
const tab = async (name) => {
  if (name !== "설정") return page.locator("#tabs a", { hasText: name }).click();
  if (!page.url().endsWith("#settings")) await page.locator("a.gear").click();
};

try {
  let t = Date.now();
  await page.goto(url);
  await must("시작하기");
  await page.getByRole("img", { name: "하루빛 로고" }).waitFor();
  await shot("0-landing");
  const preview = await page.evaluate(async () => {
    const image = new Image();
    const loaded = new Promise((done) => {
      image.onload = () => done({ width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => done({ width: 0, height: 0 });
    });
    image.src = "./share-v2.png";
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
  if (kakao?.content?.imageUrl !== new URL("./share-v2.png", url).href || kakao?.content?.imageWidth !== 800 || kakao?.content?.imageHeight !== 400)
    errors.push("카카오 미리보기 그림 주소나 크기가 다름");
  const iconOk = await page.evaluate(() => new Promise((done) => {
    const image = new Image();
    image.onload = () => done(image.naturalWidth > 0);
    image.onerror = () => done(false);
    image.src = "./icon.svg";
  }));
  if (!iconOk) errors.push("icon.svg를 열 수 없음");
  await page.getByRole("button", { name: "시작하기" }).click();
  await shot("1-first");
  const year = await page.getByLabel("태어난 해").inputValue();
  if (year !== "1980") errors.push(`태어난 해 기본값 ${year}`);
  await page.getByLabel("이름 또는 별명").fill("순자");
  await page.getByRole("button", { name: "음력" }).click();
  await page.getByLabel("태어난 해").selectOption("1948");
  await page.getByLabel("월", { exact: true }).selectOption("3");
  await page.getByLabel("일", { exact: true }).selectOption("15");
  await page.getByLabel("태어난 시간").selectOption("8");
  await page.getByRole("button", { name: "저장하기" }).click();
  await page.locator(".today-hero", { hasText: "순자님" }).waitFor({ timeout: 60000 });
  console.log(`첫 계산까지 ${Date.now() - t}ms`);
  await shot("2-today");
  // 포춘쿠키: 누르면 한마디가 나오고 그림으로 보낼 수 있다.
  await page.getByRole("button", { name: "톡 눌러 열어 보세요" }).click();
  await page.locator(".cookie-line").waitFor();
  const [cookie] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => { navigator.canShare = () => false; })
      .then(() => page.getByRole("button", { name: "이 한마디 보내기" }).click()),
  ]);
  await cookie.saveAs(`${shots}/cookie-card.png`);
  await page.locator(".cookie").scrollIntoViewIfNeeded();
  await shot("2-cookie");
  // 기본은 자세히: 시간대별, 분야별 긴 풀이, 행운
  await must("시간대별 운세");
  await must("오늘의 총운");
  await must("쉽게 풀면");
  await must("나에게 힘이 되는 것");
  await must("앞으로 30일 좋은 날 3일");
  await must("가족 정보 한 번 저장해 둘까요?");
  await page.getByRole("button", { name: "다음 달에 보기" }).click();
  await page.getByText("가족 정보 한 번 저장해 둘까요?").waitFor({ state: "detached" });
  await must("시간대별 운세");
  await page.waitForFunction(() => !document.querySelector(".loading"));
  if ((await page.locator(".card.area").count()) !== 5) errors.push("자세한 화면에 영역 풀이 5개가 없음");
  if ((await page.locator(".hours li").count()) !== 9) errors.push("시간대별 운세 칸 수가 9가 아님");
  if (await page.locator(".fold[open]").count()) errors.push("분야 풀이가 처음부터 펼쳐져 있음");
  await page.locator(".tile", { hasText: "금전" }).click();
  await page.locator(".fold.area-money[open] .advice").waitFor();
  await page.locator(".toc").getByRole("button", { name: "시간" }).click();
  await shot("2-today-hours");
  const total = (await page.locator(".today-hero .ring strong").innerText()).replace(/\D/g, "");
  const inWeek = await page.locator(".day.today .points").innerText();
  if (total !== inWeek) errors.push(`오늘 점수(${total})와 일주일의 오늘(${inWeek})이 다름`);
  await page.screenshot({ path: `${shots}/2-today-full.png`, fullPage: true });
  await page.getByRole("button", { name: "간단히 보기" }).click();
  await page.getByRole("button", { name: "자세히 보기" }).waitFor();
  if (await page.locator(".card.area").count()) errors.push("간단히 화면에 영역 상세가 보임");
  await page.screenshot({ path: `${shots}/2-today-simple-full.png`, fullPage: true });
  await page.locator(".tile", { hasText: "금전" }).click();
  await page.locator(".sheet .advice").waitFor();
  await shot("2-area-sheet");
  await page.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: "자세히 보기" }).click();
  await must("시간대별 운세");
  await page.locator(".quick").getByRole("button", { name: "내 사주" }).click();
  await must("내 사주 네 기둥");
  await tab("오늘");
  await page.getByText("점일까요?").click();
  await must("누구나 시작하는 점수");
  await page.getByRole("button", { name: "일기 저장" }).click();
  await must("먼저 골라 주세요");
  await page.getByRole("button", { name: "좋았어요" }).click();
  await page.getByLabel("한 줄 메모").fill("산책했다");
  await page.getByRole("button", { name: "일기 저장" }).click();
  await must("지난 기록 1일");
  await noSideScroll("영역 바로가기");

  await tab("운세");
  await page.getByRole("button", { name: "주간", exact: true }).click();
  await must("이번 주 흐름");
  await page.getByRole("button", { name: "이번 달", exact: true }).click();
  await must("점수 흐름");
  await must("쉽게 풀면");
  await shot("3-reading");
  for (const name of ["주간", "이번 달", "올해", "평생", "내 사주"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await noSideScroll(name);
  }
  await must("용어 풀이");
  await page.getByText("사주의 틀").click();
  await must("태어난 연·월·일·시의 네 기둥");
  await shot("3-saju");

  await tab("좋은 날");
  await must("가족 생신·제사");
  await page.getByRole("button", { name: "손 없는 날" }).click();
  await must("음력 끝자리가");
  await page.getByRole("button", { name: "다음 ▶" }).click();
  await must("2027년 1월");
  await must("계약·큰 결정");
  await page.locator(".day-detail .fact").first().waitFor();
  await page.getByRole("button", { name: "비교에 담기" }).click();
  await page.locator(".cell", { hasText: "7" }).first().click();
  await page.getByRole("button", { name: "비교에 담기" }).click();
  await must("후보 중 가장 좋아요");
  await shot("4-calendar");
  await page.getByText("＋ 날짜 추가").click();
  await page.getByLabel("이름", { exact: true }).fill("아버님 제사");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await must("2027년 2월 7일");
  const [ics] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /휴대폰 달력에 넣기/ }).click()]);
  await ics.saveAs(`${shots}/days.ics`);
  const events = readFileSync(`${shots}/days.ics`, "utf8").split("BEGIN:VEVENT").length - 1;
  if (events !== 10) errors.push(`달력 파일 일정 수 ${events}`);
  await tab("오늘");
  const newYear = page.getByRole("button", { name: /신년 운세 보기/ });
  if (await newYear.count()) {
    await newYear.click();
    await must("달마다 자세히");
  }

  await tab("재미");
  await page.getByRole("button", { name: "타로", exact: true }).click();
  await page.locator(".deck").waitFor();
  await page.locator(".deck").scrollIntoViewIfNeeded();
  await shot("5-tarot-back");
  await page.getByRole("button", { name: "카드 뽑기" }).click();
  await must("카드의 말");
  await page.locator(".flip").first().scrollIntoViewIfNeeded();
  await shot("5-tarot");
  await page.getByRole("button", { name: "건강", exact: true }).click();
  await page.getByRole("button", { name: /세 장/ }).click();
  await page.getByRole("button", { name: "카드 뽑기" }).click();
  await must("미래");
  await page.getByRole("button", { name: "띠·삼재" }).click();
  await must("쥐띠");
  await page.getByRole("button", { name: "신년운세", exact: true }).click();
  await must("달마다 자세히");
  await page.getByText(/^1월 ·/).click();
  await must("분야별 좋은 달");
  if ((await page.locator(".month-report[open] .month-area").count()) !== 5) errors.push("1월에 분야별 풀이 5개가 없음");
  await page.locator(".month-report[open]").scrollIntoViewIfNeeded();
  await shot("9-newyear-month");
  const [poster] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => { navigator.canShare = () => false; })
      .then(() => page.getByRole("button", { name: "한 장 그림으로 보내기" }).click()),
  ]);
  await poster.saveAs(`${shots}/year-card.png`);
  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: `${shots}/year-report.pdf`, format: "A4", printBackground: true });
  await page.emulateMedia({ media: "screen" });
  await noSideScroll("신년운세");
  await page.getByRole("button", { name: "궁합", exact: true }).click();
  await must("가족을 한 분 더");

  // 혼자일 때 가족 화면은 안내를 보여준다.
  await tab("가족");
  await must("가족을 넣으면 보여요");
  await shot("10-family-empty");

  // 가족 추가 → 궁합, 오늘 화면에서 바꾸기
  await tab("설정");
  await page.getByRole("button", { name: "＋ 가족 추가" }).click();
  await page.getByLabel("이름 또는 별명").fill("영수");
  await page.getByRole("button", { name: "저장하기" }).click();
  await must("영수");
  await tab("재미");
  await page.getByRole("button", { name: "궁합 보기" }).click();
  await must("두 분의 사이");
  await must("주의할 점");
  await shot("8-match");
  const saveImage = async (name, file) => {
    await page.evaluate(() => { navigator.canShare = () => false; });
    const [got] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
    await got.saveAs(`${shots}/${file}`);
    return got;
  };
  await saveImage("궁합 결과 그림으로 보내기", "match-card.png");

  // 꿈해몽
  await page.getByRole("button", { name: "꿈해몽", exact: true }).click();
  await page.getByLabel("꿈 검색").fill("돼지 꿈");
  await must("재물이 들어오는 꿈");
  await page.getByLabel("꿈 검색").fill("없는말");
  await must("찾는 꿈이 없어요");
  await page.getByRole("button", { name: "뱀", exact: true }).click();
  await must("뱀 꿈");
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
  await page.getByRole("button", { name: "관심 분야 고르기" }).click();
  await page.locator(".sheet").getByRole("button", { name: "친구" }).click();
  await page.getByRole("button", { name: "관심: 친구" }).waitFor();
  if (!(await page.locator(".tile.best").innerText()).includes("친구")) errors.push("관심 분야가 맨 앞이 아님");
  if (!(await page.locator(".card.area").first().innerText()).includes("친구")) errors.push("관심 분야 풀이가 맨 앞이 아님");

  // 아침 알림
  await tab("설정");
  await page.getByRole("button", { name: "매일 아침 알림 받기" }).click();
  await shot("13-reminder");
  const daily = await saveImage("휴대폰 달력에 넣기", "daily.ics");
  if (!readFileSync(`${shots}/daily.ics`, "utf8").includes("RRULE:FREQ=DAILY")) errors.push(`아침 알림 파일 ${daily.suggestedFilename()}`);
  await tab("가족");
  await must("모두에게 좋은 날");
  if ((await page.locator(".members li").count()) !== 2) errors.push("가족 목록이 2명이 아님");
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
  await tab("오늘");
  await page.getByLabel("누구의 운세").selectOption({ label: "순자님" });
  await page.locator(".today-hero", { hasText: "순자님" }).waitFor({ timeout: 60000 });
  await must("가족 한눈에");
  await must("오늘 안부 보내기");
  const [image] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => { navigator.canShare = () => false; })
      .then(() => page.getByRole("button", { name: "보내기", exact: true }).click())
      .then(() => page.getByRole("button", { name: "그림으로 보내기" }).click()),
  ]);
  await image.saveAs(`${shots}/card.png`);

  // 백업 → 가져오기, 엉뚱한 파일 거절
  await tab("설정");
  await page.getByText("백업·옮기기").click();
  const [backup] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "파일로 저장" }).click()]);
  await backup.saveAs(`${shots}/backup.json`);
  const input = page.locator('input[type="file"]');
  await input.setInputFiles(`${shots}/backup.json`);
  await must("가족 2명, 날짜 1개를 가져왔습니다.");
  await page.locator('input[type="file"]').setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"app":"x"}') });
  await must("백업 파일이 아닙니다");

  // 계산이 안 되는 정보(없는 음력 날짜)가 섞여 들어와도 다른 가족의 오늘 화면은 열린다.
  const broken = { id: "bad", name: "없는날", calendar: "lunar", leap: false, year: 1981, month: 1, day: 30, hour: null, minute: 0, gender: "여", city: "서울" };
  await page.locator('input[type="file"]').setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "harubit", profiles: [broken], anniversaries: [] })) });
  await must("없는날님의 정보를 확인해 주세요");

  await tab("설정");
  await page.getByRole("button", { name: "처음 화면 보기" }).click();
  await page.locator(".landing").getByRole("button", { name: "문자로 보내기" }).waitFor();
  await page.getByRole("button", { name: "시작하기" }).click();
  await page.locator(".today-hero").waitFor();

  await tab("설정");
  await page.getByRole("button", { name: "아주 크게" }).click();
  await page.getByText("화면 색").click();
  await page.getByRole("button", { name: "어둡게" }).click();
  await shot("6-settings");
  for (const name of ["오늘", "운세", "좋은 날", "재미"]) {
    await tab(name);
    await page.waitForFunction(() => !document.querySelector(".loading"));
    await noSideScroll(`아주 크게 ${name}`);
    await shot(`7-xlarge-dark-${name}`);
  }

  // 360px보다 좁은 휴대폰
  await page.setViewportSize({ width: 320, height: 640 });
  await noSideScroll("320px");

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  t = Date.now();
  await page.goto(url + "#today");
  await page.reload();
  // 다시 열면 늘 로고 화면부터 나온다.
  await page.getByRole("img", { name: "하루빛 로고" }).waitFor();
  await page.getByRole("button", { name: "시작하기" }).click();
  await page.locator(".today-hero", { hasText: "순자님" }).waitFor({ timeout: 60000 });
  console.log(`오프라인 다시 열기 ${Date.now() - t}ms`);

  await tab("설정");
  for (let i = 0; i < 2; i++) {
    await page.locator("details.row summary").first().click();
    await page.getByRole("button", { name: "지우기" }).first().click();
  }
  await must("태어난 날을 알려주세요");
} catch (e) {
  errors.push(e.message);
  await page.screenshot({ path: `${shots}/failure.png` });
}
await browser.close();
await new Promise((r) => server.httpServer.close(r));
console.log(errors.length ? `실패:\n${errors.join("\n")}` : "통과");
process.exit(errors.length ? 1 : 0);
