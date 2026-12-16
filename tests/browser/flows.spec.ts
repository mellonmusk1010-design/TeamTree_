import { test, expect } from "@playwright/test";

test("좁은 화면에서 문제 제목과 난이도를 읽고 키보드로 검색", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/problems");
  const problem = page.getByRole("link", { name: "조용한 회선", exact: true });
  const row = page.getByRole("row").filter({ has: problem });
  await expect(problem).toBeInViewport({ ratio: 1 });
  await expect(row.getByText("기초", { exact: true })).toBeInViewport({
    ratio: 1,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);

  const search = page.getByLabel("문제 검색");
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await search.fill("1002");
  await search.press("Enter");
  await expect(page).toHaveURL(/[?&]query=1002(?:&|$)/);
  await expect(problem).toBeVisible();
  await expect(
    page.getByRole("link", { name: "중계 창구", exact: true }),
  ).toHaveCount(0);
});

test("방향키로 문제와 편집기 사이의 실제 너비 조절", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/problems/relay-window");
  const divider = page.getByRole("separator", { name: "문제 영역 너비" });
  await divider.focus();
  await expect(divider).toBeFocused();
  const left = () =>
    divider.evaluate((element) => element.getBoundingClientRect().left);
  const initial = await left();
  await divider.press("ArrowRight");
  await expect.poll(left).toBeGreaterThan(initial);
  await divider.press("ArrowLeft");
  await expect.poll(left).toBeCloseTo(initial);
});

test("검색, 난이도와 태그, 빈 결과, 다음 페이지 경계", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "문제 목록" })).toBeVisible();
  await page.getByLabel("난이도", { exact: true }).selectOption("기초");
  await page.getByLabel("태그", { exact: true }).selectOption("배열");
  await page.getByRole("button", { name: "검색", exact: true }).click();
  await expect(page.getByRole("link", { name: "조용한 회선" })).toBeVisible();
  await expect(page.getByRole("link", { name: "중계 창구" })).toHaveCount(0);
  await page.getByLabel("문제 검색").fill("없는문제");
  await page.getByRole("button", { name: "검색", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "검색 결과가 없습니다" }),
  ).toBeVisible();
  await expect(page.getByLabel("다음 페이지")).toBeDisabled();
});
test("실제 Monaco 입력, 언어별 저장과 새로고침 복원", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "중계 창구" }).click();
  await expect(page.getByRole("heading", { name: "공개 예제" })).toBeVisible();
  const editor = page.locator(".monaco-editor").first();
  await expect(editor).toBeVisible();
  await editor.locator(".view-lines").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("print(123)");
  await expect(page.getByText("이 기기에 저장됨")).toBeVisible();
  await page.getByLabel("작성 언어").selectOption("C");
  await expect(editor).toContainText("#include");
  await page.getByLabel("작성 언어").selectOption("PYTHON");
  await expect(editor).toContainText("print(123)");
  await page.reload();
  await expect(editor).toContainText("print(123)");
  await expect(
    page.getByText("시연 모드 — 실제 채점 서버 연결 전"),
  ).toBeVisible();
  await page.getByRole("button", { name: "시연 제출" }).click();
  await expect(page.getByText("DEMO · 코드 미실행")).toBeVisible();
  await page.getByText("제출 상세 보기").click();
  await expect(page).toHaveURL(/\/submissions\/[0-9a-f-]+$/);
  await expect(page.getByText("DEMO · 코드 미실행")).toBeVisible();
  await page.reload();
  await expect(page.getByText("DEMO · 코드 미실행")).toBeVisible();
  await page.goto("/submissions");
  await expect(page.getByText("DEMO · 미실행")).toBeVisible();
  await expect(page.getByText("PYTHON · 시연 제출")).toBeVisible();
});
test("모바일 작업 전환과 익명 API 권한", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/problems/rack-route");
  await page.getByRole("button", { name: "코드 편집기" }).click();
  await expect(page.getByLabel("작성 언어")).toBeVisible();
  await page.getByRole("button", { name: "예제 입출력" }).click();
  await expect(page.locator(".output").getByText("입력 1")).toBeVisible();
  await page.getByRole("button", { name: "실행 결과" }).click();
  await expect(
    page.getByText("시연 모드 — 실제 채점 서버 연결 전"),
  ).toBeVisible();
  await page.getByLabel("작성 언어").selectOption("JAVA");
  await page.getByRole("button", { name: "예제 시연" }).click();
  await expect(page.getByText("DEMO · 코드 미실행")).toBeVisible();
  await page.goto("/me");
  await expect(page.getByRole("heading", { name: "내 기록" })).toBeVisible();
  const p = await (await request.get("/api/problems/rack-route")).json();
  expect(p.samples).toHaveLength(1);
  expect(p).not.toHaveProperty("cases");
  expect((await request.get("/api/problems/hidden")).status()).toBe(404);
  expect(
    (
      await request.post("/api/submissions", { data: { verdict: "AC" } })
    ).status(),
  ).toBe(400);
  expect((await request.get("/api/me/submissions")).status()).toBe(200);
  expect(
    (
      await request.patch("/api/admin/problems/rack-route", {
        data: { isPublished: true },
      })
    ).status(),
  ).toBe(401);
});
test("게스트 간 기록 격리와 요청 제한, 비공개 문제 및 위조 판정 거부", async ({
  page,
  request,
}) => {
  const health = await (await request.get("/api/health")).json();
  expect(health).toMatchObject({ ok: true, judge: "demo" });
  const data = {
    problemSlug: "peak-traffic",
    language: "C",
    sourceCode: "not executable: test only",
  };
  const submit = (extra = {}) =>
    request.post("/api/submissions", { data: { ...data, ...extra } });
  expect((await submit({ problemSlug: "unpublished" })).status()).toBe(404);
  expect((await submit({ verdict: "AC" })).status()).toBe(400);
  const first = await submit();
  expect(first.status()).toBe(201);
  const { id } = await first.json();
  const path = "/api/submissions/" + id;
  const row = await (await request.get(path)).json();
  expect(row).toMatchObject({
    status: "DEMO",
    verdict: null,
    timeMs: null,
    memoryKb: null,
  });
  expect(row).not.toHaveProperty("sourceCode");
  expect((await page.request.get(path)).status()).toBe(404);
  expect(
    (await (await page.request.get("/api/submissions")).json()).items,
  ).toEqual([]);
  for (let i = 0; i < 5; i++) expect((await submit()).status()).toBe(201);
  expect((await submit()).status()).toBe(429);
});
