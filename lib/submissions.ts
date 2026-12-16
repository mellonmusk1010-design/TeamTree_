import { db } from "./db";
import { demoMode } from "./mode";
import { demoHistory, demoResult, submitDemo } from "./demo";
import { viewer } from "./auth";
import { submissionBody } from "./contracts";
import { fail, readJson } from "./http";
import { jobs, judgeReady } from "./queue";
import type { Mode } from "../generated/prisma/client";
export const resultSelect = {
  id: true,
  status: true,
  mode: true,
  verdict: true,
  timeMs: true,
  memoryKb: true,
  errorSummary: true,
  language: true,
  createdAt: true,
  finishedAt: true,
  problem: { select: { title: true, slug: true } },
} as const;
export async function submit(req: Request, mode: Mode) {
  try {
    const user = await viewer();
    const body = await readJson(req, submissionBody);
    if (demoMode())
      return await submitDemo(body.problemSlug, body.language, mode, user?.id);
    if (!user) return fail("로그인이 필요합니다.", 401);
    if (!(await judgeReady()))
      return Response.json(
        { code: "JUDGE_UNAVAILABLE", error: "채점 서버에 연결할 수 없습니다." },
        { status: 503 },
      );
    const row = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const problem = await tx.problem.findFirst({
        where: { slug: body.problemSlug, isPublished: true },
        select: {
          id: true,
          revision: true,
          _count: {
            select: { cases: { where: { isSample: mode === "SAMPLE" } } },
          },
        },
      });
      if (!problem) throw fail("문제를 찾을 수 없습니다.", 404);
      if (!problem._count.cases)
        throw fail("채점 케이스가 준비되지 않았습니다.", 409);
      const active = await tx.submission.count({
        where: { userId: user.id, status: { in: ["QUEUED", "RUNNING"] } },
      });
      if (active) throw fail("진행 중인 제출이 있습니다.", 409);
      const recent = await tx.submission.count({
        where: {
          userId: user.id,
          createdAt: { gte: new Date(Date.now() - 60000) },
        },
      });
      if (recent >= 6) throw fail("잠시 후 다시 제출하세요.", 429);
      return tx.submission.create({
        data: {
          userId: user.id,
          problemId: problem.id,
          revision: problem.revision,
          sourceCode: body.sourceCode,
          language: body.language,
          mode,
        },
        select: { id: true, status: true },
      });
    });
    // DB의 대기 행이 영속 작업 목록이다. Redis 오류는 worker 재동기화로 복구한다.
    await jobs()
      .add(
        "judge",
        { id: row.id },
        { jobId: row.id, removeOnComplete: true, removeOnFail: true },
      )
      .catch(() => {});
    return Response.json(row, { status: 202 });
  } catch (e) {
    return e instanceof Response
      ? e
      : fail("제출 요청을 처리하지 못했습니다.", 503);
  }
}
export async function personalHistory(userId: string, cursor?: string) {
  if (
    cursor &&
    !(await db.submission.findFirst({
      where: { userId, id: cursor, problem: { isPublished: true } },
      select: { id: true },
    }))
  )
    return null;
  const rows = await db.submission.findMany({
    where: { userId, problem: { isPublished: true } },
    select: resultSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 21,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  return {
    items: rows.slice(0, 20),
    nextCursor: rows.length > 20 ? rows[19].id : null,
  };
}
export async function ownedResult(
  id: string,
  user: { id: string; admin: boolean } | null,
) {
  if (demoMode()) return demoResult(id, user?.id);
  if (!user) return null;
  return db.submission.findFirst({
    where: {
      id,
      problem: { isPublished: true },
      ...(!user.admin && { userId: user.id }),
    },
    select: resultSelect,
  });
}
export async function history(userId?: string, cursor?: string) {
  if (demoMode()) return demoHistory(userId);
  return userId ? personalHistory(userId, cursor) : null;
}
