import { lstat, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { metadata, type Case, type PublicProblem } from "./contracts";

const fileLimit = 256 * 1024;
const privateInputLimit = 3 * 1024 * 1024;
async function readBounded(file: string, limit = fileLimit) {
  const info = await lstat(file);
  if (!info.isFile() || info.size > limit)
    throw Error("문제 파일 형식 또는 용량 오류");
  return new TextDecoder("utf-8", { fatal: true }).decode(await readFile(file));
}
export async function readPairs(
  dir: string,
  kind: "sample" | "private" = "sample",
): Promise<Case[]> {
  if (!(await lstat(dir)).isDirectory()) throw Error("케이스 폴더 오류");
  const names = (await readdir(dir)).sort();
  const inputs = names.filter((n) => /^[0-9]+\.in$/.test(n));
  if (
    !inputs.length ||
    inputs.length > 100 ||
    names.length !== 2 * inputs.length
  )
    throw Error("입출력 쌍 개수 오류");
  const cases: Case[] = [];
  let bytes = 0;
  for (const name of inputs) {
    const out = name.replace(/\.in$/, ".out");
    if (!names.includes(out)) throw Error("출력 파일 누락");
    const [input, expectedOutput] = await Promise.all([
      readBounded(
        path.join(dir, name),
        kind === "private" ? privateInputLimit : fileLimit,
      ),
      readBounded(path.join(dir, out)),
    ]);
    if (!input.trim() || !expectedOutput.trim()) throw Error("빈 입출력");
    bytes += Buffer.byteLength(input) + Buffer.byteLength(expectedOutput);
    if (kind === "private" && bytes > 16 * 1024 * 1024)
      throw Error("비공개 케이스 합계 용량 초과");
    cases.push({ order: Number.parseInt(name, 10), input, expectedOutput });
  }
  if (
    cases.some((c) => !Number.isSafeInteger(c.order) || c.order > 2147483647) ||
    new Set(cases.map((c) => c.order)).size !== cases.length
  )
    throw Error("케이스 번호 오류");
  return cases.sort((a, b) => a.order - b.order);
}
export async function publicFiles(root = "problems"): Promise<PublicProblem[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const problems = await Promise.all(
    entries.map(async (entry) => {
      const dir = path.join(root, entry.name);
      const meta = metadata.parse(
        JSON.parse(await readBounded(path.join(dir, "metadata.json"))),
      );
      if (!entry.isDirectory() || String(meta.number) !== entry.name)
        throw Error("문제 폴더 번호 불일치");
      const statementMd = await readBounded(path.join(dir, "problem.md"));
      if (!statementMd.trim()) throw Error("문제 설명 누락");
      return {
        ...meta,
        statementMd,
        samples: await readPairs(path.join(dir, "samples")),
      };
    }),
  );
  if (new Set(problems.map((p) => p.slug)).size !== problems.length)
    throw Error("중복 slug");
  return problems.sort((a, b) => a.number - b.number);
}
