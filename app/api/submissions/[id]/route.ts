import { demoMode } from "@/lib/mode";
import { viewer } from "@/lib/auth";
import { ownedResult } from "@/lib/submissions";
import { fail } from "@/lib/http";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const user = await viewer();
    if (!user && !demoMode()) return fail("로그인이 필요합니다.", 401);
    const row = await ownedResult((await ctx.params).id, user);
    return row ? Response.json(row) : fail("기록을 찾을 수 없습니다.", 404);
  } catch {
    return fail("기록을 불러올 수 없습니다.", 503);
  }
}
