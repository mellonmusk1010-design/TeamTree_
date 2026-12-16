import { viewer } from "@/lib/auth";
import { history } from "@/lib/submissions";
import { demoMode } from "@/lib/mode";
import { fail } from "@/lib/http";
export async function GET(req: Request) {
  try {
    const user = await viewer();
    if (!user && !demoMode()) return fail("로그인이 필요합니다.", 401);
    const cursor = new URL(req.url).searchParams.get("cursor") ?? undefined;
    if (cursor && (cursor.length > 100 || demoMode()))
      return fail("잘못된 커서입니다.", 400);
    const list = await history(user?.id, cursor);
    return list ? Response.json(list) : fail("잘못된 커서입니다.", 400);
  } catch {
    return fail("기록을 불러올 수 없습니다.", 503);
  }
}
