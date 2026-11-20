import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { metadata, type Case, type PublicProblem } from "./contracts";

async function readBounded(file: string) {
  if ((await stat(file)).size > 256 * 1024) throw Error("문제 파일 용량 초과");
  return readFile(file, "utf8");
}
export async function readPairs(dir: string): Promise<Case[]> {
  const names = (await readdir(dir)).sort();
  const inputs = names.filter((n) => /^[0-9]+\.in$/.test(n));
  if (
    !inputs.length ||
    inputs.length > 100 ||
    names.length !== 2 * inputs.length
  )
    throw Error("입출력 쌍 개수 오류");
  const cases = await Promise.all(
    inputs.map(async (name) => {
      const out = name.replace(/\.in$/, ".out");
      if (!names.includes(out)) throw Error("출력 파일 누락");
      const [input, expectedOutput] = await Promise.all([
        readBounded(path.join(dir, name)),
        readBounded(path.join(dir, out)),
      ]);
      if (!input.trim() || !expectedOutput.trim()) throw Error("빈 입출력");
      return { order: Number.parseInt(name, 10), input, expectedOutput };
    }),
  );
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
