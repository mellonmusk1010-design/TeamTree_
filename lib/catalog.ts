import { db, databaseConfigured } from "./db";
import { publicFiles } from "./files";
import type { PublicProblem } from "./contracts";
import type { Prisma } from "../generated/prisma/client";
const meta = {
  number: true,
  slug: true,
  title: true,
  difficulty: true,
  tags: true,
  timeLimitMs: true,
  memoryLimitMb: true,
} as const;
export function filters(params: URLSearchParams) {
  return {
    query: (params.get("query") ?? "").trim().slice(0, 100),
    difficulty: params.get("difficulty") ?? "",
    tag: params.get("tag") ?? "",
    page: Math.max(
      1,
      Math.min(100000, parseInt(params.get("page") ?? "1", 10) || 1),
    ),
  };
}
export async function catalog(f: ReturnType<typeof filters>, recent = false) {
  const size = 15;
  if (!databaseConfigured()) {
    const all = await publicFiles();
    if (recent) all.reverse();
    const rows = all.filter(
      (p) =>
        (!f.difficulty || p.difficulty === f.difficulty) &&
        (!f.tag || p.tags.includes(f.tag)) &&
        (p.title.toLowerCase().includes(f.query.toLowerCase()) ||
          String(p.number) === f.query ||
          p.tags.includes(f.query)),
    );
    return {
      items: rows.slice((f.page - 1) * size, f.page * size).map((p) => ({
        number: p.number,
        slug: p.slug,
        title: p.title,
        difficulty: p.difficulty,
        tags: p.tags,
        timeLimitMs: p.timeLimitMs,
        memoryLimitMb: p.memoryLimitMb,
      })),
      total: rows.length,
      tags: [...new Set(all.flatMap((p) => p.tags))].sort(),
      page: f.page,
      pages: Math.max(1, Math.ceil(rows.length / size)),
    };
  }
  const number = Number(f.query);
  const where: Prisma.ProblemWhereInput = {
    isPublished: true,
    ...(f.difficulty && { difficulty: f.difficulty }),
    ...(f.tag && { tags: { has: f.tag } }),
    ...(f.query && {
      OR: [
        { title: { contains: f.query, mode: "insensitive" } },
        { tags: { has: f.query } },
        ...(Number.isSafeInteger(number) && number > 0 && number < 1000000
          ? [{ number }]
          : []),
      ],
    }),
  };
  const [items, total, tagRows] = await db.$transaction([
    db.problem.findMany({
      where,
      select: meta,
      orderBy: recent
        ? [{ createdAt: "desc" }, { number: "desc" }]
        : { number: "asc" },
      skip: (f.page - 1) * size,
      take: size,
    }),
    db.problem.count({ where }),
    db.problem.findMany({
      where: { isPublished: true },
      select: { tags: true },
    }),
  ]);
  return {
    items,
    total,
    tags: [...new Set(tagRows.flatMap((p) => p.tags))].sort(),
    page: f.page,
    pages: Math.max(1, Math.ceil(total / size)),
  };
}
export async function publishedTitles(slugs: string[]) {
  if (!slugs.length) return new Map<string, string>();
  const rows = databaseConfigured()
    ? await db.problem.findMany({
        where: { slug: { in: slugs }, isPublished: true },
        select: { slug: true, title: true },
      })
    : await publicFiles();
  return new Map(rows.map((row) => [row.slug, row.title]));
}
export async function detail(slug: string): Promise<PublicProblem | null> {
  if (!databaseConfigured())
    return (await publicFiles()).find((p) => p.slug === slug) ?? null;
  const row = await db.problem.findFirst({
    where: { slug, isPublished: true },
    select: {
      ...meta,
      statementMd: true,
      cases: {
        where: { isSample: true },
        orderBy: { order: "asc" },
        select: { order: true, input: true, expectedOutput: true },
      },
    },
  });
  if (!row) return null;
  const { cases, ...rest } = row;
  return {
    ...rest,
    difficulty: rest.difficulty as PublicProblem["difficulty"],
    samples: cases,
  };
}
