import assert from "node:assert/strict";
import test from "node:test";
import { judgeEnabled } from "../lib/mode";
import { probe } from "../worker/judge";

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
