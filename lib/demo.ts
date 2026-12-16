import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { cookies } from "next/headers";
import { detail, publishedTitles } from "./catalog";
import { fail } from "./http";
import type { Language, Mode } from "../generated/prisma/client";

// 시연 요청의 메타데이터만 보관한다. 채점 큐와 판정 테이블에 접근하지 않는다.
let connection: DatabaseSync | undefined;
function store() {
  if (connection) return connection;
  mkdirSync(".teamtree", { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(".teamtree/demo.sqlite");
  db.exec(`
    PRAGMA busy_timeout=2500;
    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, slug TEXT NOT NULL,
      language TEXT NOT NULL, mode TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS recent ON requests(owner, created DESC);
    CREATE INDEX IF NOT EXISTS expiry ON requests(created);
  `);
  connection = db;
  return db;
}
export function checkDemoStore() {
  store().prepare("SELECT id FROM requests LIMIT 1").get();
}
const lifetime = 7 * 86400;
async function owner(userId?: string, create = false) {
  if (userId) return "user/" + userId;
  const jar = await cookies();
  let token = jar.get("tt-demo")?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    if (!create) return;
    token = randomBytes(32).toString("hex");
    jar.set("tt-demo", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: lifetime,
      secure: process.env.AUTH_URL?.startsWith("https://") ?? false,
    });
  }
  return createHash("sha256").update(token).digest("hex");
}
export async function submitDemo(
  slug: string,
  language: Language,
  mode: Mode,
  userId?: string,
) {
  if (!(await detail(slug))) throw fail("문제를 찾을 수 없습니다.", 404);
  const key = await owner(userId, true);
  const db = store();
  const now = Date.now();
  const id = randomUUID();
  db.prepare("DELETE FROM requests WHERE created < ?").run(
    now - lifetime * 1000,
  );
  const result = db
    .prepare(
      `INSERT INTO requests (id,owner,slug,language,mode,created)
    SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM requests WHERE owner=? AND created>?) < 6
    AND (SELECT COUNT(*) FROM requests WHERE created>?) < 180`,
    )
    .run(id, key!, slug, language, mode, now, key!, now - 60000, now - 60000);
  if (!result.changes)
    throw fail("분당 제출 한도에 도달했습니다. 잠시 후 다시 시도하세요.", 429);
  return Response.json({ id, status: "DEMO" }, { status: 201 });
}
type DemoRow = {
  id: string;
  slug: string;
  language: Language;
  mode: Mode;
  created: number;
};
function present(row: DemoRow, title?: string) {
  if (!title) return null;
  return {
    id: row.id,
    status: "DEMO" as const,
    mode: row.mode,
    language: row.language,
    createdAt: new Date(row.created),
    problem: { slug: row.slug, title },
    verdict: null,
    timeMs: null,
    memoryKb: null,
    errorSummary: null,
  };
}
export async function demoResult(id: string, userId?: string) {
  const key = await owner(userId);
  if (!key) return null;
  const row = store()
    .prepare("SELECT * FROM requests WHERE owner=? AND id=? AND created>=?")
    .get(key, id, Date.now() - lifetime * 1000) as DemoRow | undefined;
  return row ? present(row, (await detail(row.slug))?.title) : null;
}
export async function demoHistory(userId?: string) {
  const key = await owner(userId);
  const rows = key
    ? (store()
        .prepare(
          "SELECT * FROM requests WHERE owner=? AND created>=? ORDER BY created DESC, rowid DESC LIMIT 20",
        )
        .all(key, Date.now() - lifetime * 1000) as DemoRow[])
    : [];
  const titles = await publishedTitles(rows.map((row) => row.slug));
  const items = rows.map((row) => present(row, titles.get(row.slug)));
  return { items: items.filter((item) => item !== null), nextCursor: null };
}
