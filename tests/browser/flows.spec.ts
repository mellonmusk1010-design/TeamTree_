import { test, expect } from "@playwright/test";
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
    page.getByRole("button", { name: "제출", exact: true }),
  ).toBeDisabled();
  await expect(page.getByText("채점 서버 미구축 · 시연 모드")).toBeVisible();
});
test("모바일 작업 전환과 익명 API 권한", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/problems/rack-route");
  await page.getByRole("button", { name: "코드 편집기" }).click();
  await expect(page.getByLabel("작성 언어")).toBeVisible();
  await page.getByRole("button", { name: "예제 입출력" }).click();
  await expect(page.locator(".output").getByText("입력 1")).toBeVisible();
  await page.getByRole("button", { name: "실행 결과" }).click();
  await expect(page.getByText("채점 서버 미구축 · 시연 모드")).toBeVisible();
  await expect(page.getByRole("button", { name: "예제 실행" })).toBeDisabled();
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
  ).toBe(401);
  expect((await request.get("/api/me/submissions")).status()).toBe(401);
  expect(
    (
      await request.patch("/api/admin/problems/rack-route", {
        data: { isPublished: true },
      })
    ).status(),
  ).toBe(401);
});
