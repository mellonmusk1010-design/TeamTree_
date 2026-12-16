import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { submissionBody, metadata } from "../lib/contracts";
import { publicFiles, readPairs } from "../lib/files";
import { aggregate, classify, judgeConfig, normalize } from "../worker/judge";
import { readJson } from "../lib/http";
test("공개 카탈로그의 문제 번호와 공개 예제 회귀 검사", async () => {
  const rows = await publicFiles();
  assert.deepEqual(
    rows.map((p) => [p.number, p.samples[0].expectedOutput.trim()]),
    [
      [1001, "3"],
      [1002, "3"],
      [1003, "2"],
      [1004, "4"],
      [1005, "2 12"],
    ],
  );
});
test("파일 쌍과 숫자 제한 검사", async () => {
  const d = await mkdtemp(join(tmpdir(), "teamtree-"));
  try {
    await writeFile(join(d, "01.in"), "one");
    await assert.rejects(readPairs(d));
    await writeFile(join(d, "01.out"), "");
    await assert.rejects(readPairs(d));
    await writeFile(join(d, "01.out"), "ok");
    await writeFile(join(d, "01.in"), "x".repeat(256 * 1024 + 1));
    await assert.rejects(readPairs(d));
    assert.equal((await readPairs(d, "private")).length, 1);
    await writeFile(join(d, "01.in"), "x".repeat(3 * 1024 * 1024 + 1));
    await assert.rejects(readPairs(d, "private"));
  } finally {
    await rm(d, { recursive: true });
  }
  const p = (await publicFiles())[0];
  assert.equal(metadata.safeParse({ ...p, timeLimitMs: -1 }).success, false);
});
const valid = {
  problemSlug: "rack-route",
  language: "JAVA",
  sourceCode: "class Main {}",
};
test("조작된 판정, 권한, 코드 크기, 언어, slug 거절", () => {
  assert.ok(submissionBody.safeParse(valid).success);
  for (const change of [
    { verdict: "AC" },
    { role: "ADMIN" },
    { expectedOutput: "1" },
    { language: "JS" },
    { sourceCode: "가".repeat(22000) },
    { sourceCode: " " },
    { problemSlug: "../secret" },
  ])
    assert.ok(!submissionBody.safeParse({ ...valid, ...change }).success);
});
test("큰 HTTP 본문 및 다른 출처 요청 거절", async () => {
  for (const [body, origin, status] of [
    ["x".repeat(400001), "http://localhost", 413],
    ["{}", "https://elsewhere.example", 403],
  ] as const) {
    const req = new Request("http://localhost/test", {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body,
    });
    await assert.rejects(
      readJson(req, submissionBody),
      (r: Response) => r.status === status,
    );
  }
});
test("Judge0 모의 응답 분류 및 정규화", () => {
  const reply = {
    status: { id: 3 },
    stdout: Buffer.from("안녕\r\n\n").toString("base64"),
    time: "0.012",
    memory: 20,
  };
  assert.deepEqual(classify(reply, "안녕\n", 256), {
    verdict: "AC",
    timeMs: 12,
    memoryKb: 20,
  });
  assert.equal(classify(reply, "안녕 ", 256).verdict, "WA");
  assert.equal(classify({ ...reply, memory: 257 }, "안녕", 256).verdict, "MLE");
  for (const [id, verdict] of [
    [4, "WA"],
    [5, "TLE"],
    [6, "CE"],
    [11, "RE"],
    [13, "SYSTEM_ERROR"],
    [14, "SYSTEM_ERROR"],
  ] as const)
    assert.equal(classify({ status: { id } }, "", 256).verdict, verdict);
  assert.equal(normalize(" a\t\r\n"), " a\t");
});
test("손상된 Base64 응답은 정답으로 기록하지 않는다", () => {
  const reply = { status: { id: 3 }, stdout: "T0s=!" };
  assert.equal(classify(reply, "OK", 1024).verdict, "SYSTEM_ERROR");
  assert.equal(
    classify({ ...reply, stdout: "T0s=\n" }, "OK", 1024).verdict,
    "AC",
  );
  assert.equal(
    classify({ ...reply, stdout: "/w==" }, "OK", 1024).verdict,
    "WA",
  );
});
test("첫 실패에서 중단하고 빈 케이스의 AC를 거부", async () => {
  const cases = [1, 2, 3].map((order) => ({
    order,
    input: "",
    expectedOutput: "",
  }));
  let calls = 0;
  const result = await aggregate(cases, async (c) => {
    calls++;
    return {
      verdict: c.order === 2 ? "WA" : "AC",
      timeMs: c.order,
      memoryKb: 100,
    };
  });
  assert.equal(calls, 2);
  assert.equal(result.verdict, "WA");
  await assert.rejects(aggregate([], async () => result));
});
test("기본 실행 게이트 닫힘", () => {
  assert.throws(() => judgeConfig());
});
test("로컬 웹 요청의 호스트와 포트를 모두 확인", async () => {
  const req = (origin: string) =>
    new Request("http://localhost:3207/api/submissions", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3207",
        origin,
        "content-type": "application/json",
      },
      body: JSON.stringify(valid),
    });
  const own = process.env.AUTH_URL
    ? new URL(process.env.AUTH_URL).origin
    : "http://127.0.0.1:3207";
  assert.deepEqual(await readJson(req(own), submissionBody), valid);
  await assert.rejects(
    readJson(req("http://127.0.0.1:3218"), submissionBody),
    (e: Response) => e.status === 403,
  );
});
