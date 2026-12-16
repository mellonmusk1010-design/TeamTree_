import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";

// 새로 만든 테스트 DB와 전용 Redis 인스턴스에서 실행한다.
const db = new URL(process.env.DATABASE_URL ?? "");
const redis = new URL(process.env.REDIS_URL ?? "");
if (
  db.hostname !== "127.0.0.1" ||
  !db.pathname.endsWith("_test") ||
  redis.hostname !== "127.0.0.1" ||
  redis.pathname !== "/15"
)
  throw Error("로컬 전용 테스트 DB와 Redis 15번을 지정하세요.");
delete process.env.TEAMTREE_PRIVATE_ROOT;
Object.assign(process.env, {
  TEAMTREE_INTEGRATION: "1",
  TEST_PORT: "3211",
  AUTH_URL: "http://127.0.0.1:3211",
  AUTH_SECRET: randomBytes(32).toString("hex"),
  AUTH_GITHUB_ID: "test",
  AUTH_GITHUB_SECRET: "test",
  ADMIN_GITHUB_IDS: randomUUID(),
  JUDGE_ENABLED: "true",
  JUDGE_ISOLATION_VERIFIED: "true", // judge.invalid의 모의 응답 전용
  JUDGE_MODE: "judge0",
  JUDGE_URL: "https://judge.invalid",
  JUDGE_TOKEN: "fixture-only",
  JUDGE_LANGUAGE_C: "1",
  JUDGE_LANGUAGE_PYTHON: "2",
  JUDGE_LANGUAGE_JAVA: "3",
});
function run(script, ...args) {
  const result = spawnSync(process.execPath, [script, ...args], {
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.status !== 0) throw Error("통합 검증 실패");
}
for (let i = 0; i < 2; i++) {
  run("node_modules/prisma/build/index.js", "migrate", "deploy");
  run("node_modules/tsx/dist/cli.mjs", "scripts/import.ts", "--publish-new");
}
run("node_modules/@playwright/test/cli.js", "test");
