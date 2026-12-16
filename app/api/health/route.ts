import { databaseConfigured, db } from "@/lib/db";
import { publicFiles } from "@/lib/files";
import { demoMode } from "@/lib/mode";
import { checkDemoStore } from "@/lib/demo";
import { judgeReady } from "@/lib/queue";
export const dynamic = "force-dynamic";
export async function GET() {
  let database = databaseConfigured() ? "unavailable" : "unconfigured";
  try {
    if (databaseConfigured()) {
      await db.problem.count({ where: { isPublished: true } });
      database = "ok";
    } else await publicFiles();
    if (demoMode()) checkDemoStore();
    const judge = demoMode()
      ? "demo"
      : (await judgeReady())
        ? "ready"
        : "unavailable";
    return Response.json(
      { ok: true, database, judge },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { ok: false, database, error: "저장소 상태를 확인하세요." },
      { status: 503 },
    );
  }
}
