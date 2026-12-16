import "dotenv/config";
import { randomUUID } from "node:crypto";
import { Worker } from "bullmq";
import { db } from "../lib/db";
import { judgeEnabled } from "../lib/mode";
import { jobs, queueName, pulseKey, redisConnection } from "../lib/queue";
import { aggregate, judgeConfig, runCase, probe, type Report } from "./judge";

async function processId(id: string) {
  const attempt = randomUUID();
  const claim = await db.submission.updateMany({
    where: { id, status: { in: ["QUEUED", "RUNNING"] } },
    data: { attempt, status: "RUNNING" },
  });
  if (!claim.count) return;
  let revision: string | undefined;
  let result: Report = {
    verdict: "SYSTEM_ERROR",
    timeMs: null,
    memoryKb: null,
  };
  try {
    const row = await db.submission.findUniqueOrThrow({
      where: { id },
      include: {
        problem: { include: { cases: { orderBy: { order: "asc" } } } },
      },
    });
    if (row.revision !== row.problem.revision || !row.problem.isPublished)
      throw Error("문제 변경");
    revision = row.revision;
    result = await aggregate(
      row.problem.cases.filter((c) => c.isSample === (row.mode === "SAMPLE")),
      (c) => runCase(row.sourceCode, row.language, row.problem, c),
    );
  } catch {
    /* 원본 오류에는 내부 주소나 테스트 데이터가 들어갈 수 있다. */
  }
  // 채점 도중 게시 상태나 revision이 바뀌면 이전 케이스의 결과를 확정하지 않는다.
  const recorded = await db.submission.updateMany({
    where: {
      id,
      attempt,
      status: "RUNNING",
      ...(revision !== undefined
        ? { problem: { isPublished: true, revision } }
        : {}),
    },
    data: {
      ...result,
      status: "FINISHED",
      finishedAt: new Date(),
      errorSummary:
        result.verdict === "SYSTEM_ERROR"
          ? "채점 환경 또는 문제 구성을 확인해야 합니다."
          : null,
    },
  });
  if (!recorded.count)
    await db.submission.updateMany({
      where: { id, attempt, status: "RUNNING" },
      data: {
        status: "FINISHED",
        verdict: "SYSTEM_ERROR",
        timeMs: null,
        memoryKb: null,
        finishedAt: new Date(),
        errorSummary: "문제 공개 상태 또는 버전이 변경되었습니다.",
      },
    });
}
async function start() {
  if (!judgeEnabled()) {
    console.log("채점 비활성");
    return;
  }
  judgeConfig();
  await probe();
  const worker = new Worker(
    queueName,
    async (job) => {
      // 채점 정책 변경 직후에도 대기 중인 소스를 그대로 전달하지 않는다.
      await probe();
      return processId(job.data.id);
    },
    {
      connection: redisConnection(),
      concurrency: 1,
    },
  );
  worker.on("error", () => console.error("작업 연결 오류"));
  let closing = false;
  async function sync() {
    try {
      await probe();
      const rows = await db.submission.findMany({
        where: { status: { in: ["QUEUED", "RUNNING"] } },
        orderBy: { createdAt: "asc" },
        take: 100,
        select: { id: true },
      });
      for (const row of rows)
        await jobs().add("judge", row, {
          jobId: row.id,
          removeOnComplete: true,
          removeOnFail: true,
        });
      await (await jobs().client).set(pulseKey, "1", { PX: 20000 });
    } catch {
      await jobs()
        .client.then((client) => client.del(pulseKey))
        .catch(() => {});
      console.error("채점 연결 또는 대기열 동기화 실패");
    }
    if (!closing) setTimeout(sync, 5000);
  }
  for (const sig of ["SIGTERM", "SIGINT"] as const)
    process.once(sig, async () => {
      closing = true;
      await worker.close();
      await jobs().close();
      await db.$disconnect();
    });
  await sync();
}
start().catch(() => {
  console.error("worker 시작 실패");
  process.exitCode = 1;
});
