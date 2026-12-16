import assert from "node:assert/strict";
import test from "node:test";
import { judgeEnabled } from "../lib/mode";
import { probe, runCase, transferTimeout } from "../worker/judge";

test("격리 승인 누락, 정책 불일치, 과대 응답은 모두 차단", async (t) => {
  const previous = { ...process.env };
  t.after(() => {
    process.env = previous;
  });
  Object.assign(process.env, {
    JUDGE_MODE: "judge0",
    JUDGE_ENABLED: "true",
    JUDGE_ISOLATION_VERIFIED: "false",
    JUDGE_URL: "https://judge.invalid",
    JUDGE_TOKEN: "mock",
    JUDGE_LANGUAGE_C: "1",
    JUDGE_LANGUAGE_PYTHON: "2",
    JUDGE_LANGUAGE_JAVA: "3",
  });
  let network = false;
  let version = "1.13.1";
  const mock = t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.origin, "https://judge.invalid");
    if (url.pathname === "/version") return new Response(version);
    if (url.pathname === "/languages")
      return Response.json([
        { id: 1, name: "C (test)" },
        { id: 2, name: "Python (test)" },
        { id: 3, name: "Java (test)" },
      ]);
    assert.equal(url.pathname, "/config_info");
    return Response.json({
      maintenance_mode: false,
      enable_network: false,
      allow_enable_network: network,
      enable_callbacks: false,
      enable_additional_files: false,
      enable_command_line_arguments: false,
      enable_compiler_options: false,
      enable_wait_result: false,
      enable_batched_submissions: false,
    });
  });
  assert.equal(judgeEnabled(), false);
  await assert.rejects(probe(), /채점 비활성/);
  assert.equal(mock.mock.calls.length, 0);
  process.env.JUDGE_ISOLATION_VERIFIED = "true";
  assert.deepEqual(await probe(), { version: "1.13.1" });
  network = true;
  await assert.rejects(probe());
  network = false;
  version = "1.13.0";
  await assert.rejects(probe());
  version = "x".repeat(524289);
  await assert.rejects(probe(), /크기 초과/);
});

test("세 언어의 비동기 채점 요청과 정책 변경 차단", async (t) => {
  const previous = { ...process.env };
  t.after(() => {
    process.env = previous;
  });
  Object.assign(process.env, {
    JUDGE_MODE: "judge0",
    JUDGE_ENABLED: "true",
    JUDGE_ISOLATION_VERIFIED: "true",
    JUDGE_URL: "https://judge.invalid",
    JUDGE_TOKEN: "mock",
    JUDGE_LANGUAGE_C: "1",
    JUDGE_LANGUAGE_PYTHON: "2",
    JUDGE_LANGUAGE_JAVA: "3",
  });
  const languages = ["C", "PYTHON", "JAVA"] as const;
  const submitted: number[] = [];
  let maintenance = false;
  let pending = true;
  const sample = { order: 1, input: "test\n", expectedOutput: "result\n" };
  t.mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    assert.equal(url.origin, "https://judge.invalid");
    assert.equal(init.redirect, "error");
    assert.equal(new Headers(init.headers).get("X-Auth-Token"), "mock");
    if (url.pathname === "/version") return new Response("1.13.1\n");
    if (url.pathname === "/languages")
      return Response.json(languages.map((name, i) => ({ id: i + 1, name })));
    if (url.pathname === "/config_info")
      return Response.json({
        maintenance_mode: maintenance,
        enable_network: false,
        allow_enable_network: false,
        enable_callbacks: false,
        enable_additional_files: false,
        enable_command_line_arguments: false,
        enable_compiler_options: false,
        enable_wait_result: false,
        enable_batched_submissions: false,
      });
    if (url.pathname === "/submissions") {
      assert.equal(init.method, "POST");
      assert.equal(url.searchParams.get("wait"), "false");
      assert.equal(url.searchParams.get("base64_encoded"), "true");
      const payload = JSON.parse(String(init.body));
      assert.deepEqual(payload, {
        language_id: submitted.length + 1,
        source_code: Buffer.from("fixture").toString("base64"),
        stdin: Buffer.from(sample.input).toString("base64"),
        cpu_time_limit: 1,
        wall_time_limit: 4,
        memory_limit: 262144,
        max_file_size: 256,
        max_processes_and_or_threads: 64,
        enable_network: false,
      });
      submitted.push(payload.language_id);
      return Response.json({ token: "test-job" });
    }
    assert.equal(url.pathname, "/submissions/test-job");
    if (pending) {
      pending = false;
      return Response.json({ status: { id: 2 } });
    }
    return Response.json({
      status: { id: 3 },
      stdout: Buffer.from("result\r\n").toString("base64"),
      time: "0.002",
      memory: 64,
    });
  });
  const limits = { timeLimitMs: 1000, memoryLimitMb: 256 };
  for (const lang of languages) {
    assert.deepEqual(await runCase("fixture", lang, limits, sample), {
      verdict: "AC",
      timeMs: 2,
      memoryKb: 64,
    });
  }
  maintenance = true;
  await assert.rejects(runCase("fixture", "C", limits, sample), /설정 오류/);
  assert.deepEqual(submitted, [1, 2, 3]);
});

test("직렬 연결 전송 제한은 제출 본문에만 적용하고 최대 10분으로 제한", () => {
  const large = "x".repeat(3 * 1024 * 1024);
  assert.equal(transferTimeout(large, ""), 5000);
  assert.equal(transferTimeout(undefined, "8192"), 5000);
  assert.equal(transferTimeout(large, "8192"), 389000);
  assert.equal(transferTimeout(large, "1024"), 600000);
  assert.throws(() => transferTimeout(large, "0"));
});
