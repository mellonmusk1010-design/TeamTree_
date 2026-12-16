import "dotenv/config";
import { createHash } from "node:crypto";
import { lstat } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { Prisma } from "../generated/prisma/client";
import { db } from "../lib/db";
import { publicFiles, readPairs } from "../lib/files";

async function run() {
  const collection = await publicFiles();
  const root = process.env.TEAMTREE_PRIVATE_ROOT;
  if (
    root !== undefined &&
    (!isAbsolute(root) || !(await lstat(root)).isDirectory())
  )
    throw Error("비공개 폴더 경로 오류");
  const required =
    root !== undefined || process.argv.includes("--require-private");
  const batches = await Promise.all(
    collection.map(async (problem) => {
      const folder = join(root ?? "private-problems", String(problem.number));
      const exists = await lstat(folder).then(
        (info) => {
          if (!info.isDirectory()) throw Error("비공개 문제 폴더 오류");
          return true;
        },
        (e: NodeJS.ErrnoException) => {
          if (e.code === "ENOENT") return false;
          throw e;
        },
      );
      if (!exists && required) throw Error("비공개 문제 누락");
      const hidden = exists
        ? await readPairs(join(folder, "tests"), "private")
        : undefined;
      if (hidden && required) {
        const inputs = new Set(
          problem.samples.map((c) => c.input.trim().replaceAll("\r\n", "\n")),
        );
        for (const c of hidden) {
          const key = c.input.trim().replaceAll("\r\n", "\n");
          if (inputs.has(key))
            throw Error("공개 예제와 중복되거나 반복된 입력");
          inputs.add(key);
        }
      }
      return { problem, hidden };
    }),
  );
  if (process.argv.includes("--validate")) {
    const count = batches.reduce((n, row) => n + (row.hidden?.length ?? 0), 0);
    console.log(
      collection.length + "개 문제 형식 확인, 비공개 케이스 " + count + "개",
    );
    return;
  }
  await db.$transaction(
    async (tx) => {
      for (const { problem, hidden } of batches) {
        const { samples, ...data } = problem;
        const previous = await tx.problem.findUnique({
          where: { number: data.number },
          include: {
            cases: {
              where: { isSample: false },
              orderBy: { order: "asc" },
              select: { order: true, input: true, expectedOutput: true },
            },
          },
        });
        if (previous && previous.slug !== data.slug)
          throw Error("기존 번호의 slug 변경 불가");
        const cases = [
          ...samples.map((c) => ({ ...c, isSample: true })),
          ...(hidden ?? previous?.cases ?? []).map((c) => ({
            ...c,
            isSample: false,
          })),
        ];
        const revision = createHash("sha256")
          .update(
            JSON.stringify([
              data,
              cases.map((c) => [
                c.isSample,
                c.order,
                c.input,
                c.expectedOutput,
              ]),
            ]),
          )
          .digest("hex");
        if (previous?.revision === revision) continue;
        await tx.problem.upsert({
          where: { number: data.number },
          create: {
            ...data,
            revision,
            isPublished: process.argv.includes("--publish-new"),
            cases: { create: cases },
          },
          update: {
            ...data,
            revision,
            cases: { deleteMany: {}, create: cases },
          },
        });
      }
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 60000,
    },
  );
  console.log(collection.length + "개 문제 동기화 완료");
}
run()
  .catch(() => {
    console.error(
      "가져오기 실패. 연결, 메타데이터, 파일 쌍 또는 동시 수정 여부를 확인하세요.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
