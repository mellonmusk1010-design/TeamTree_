import { viewer } from "@/lib/auth";
import { ownedResult } from "@/lib/submissions";
import { fail } from "@/lib/http";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await viewer();
  if (!user) return fail("로그인이 필요합니다.", 401);
  const row = await ownedResult((await ctx.params).id, user);
  return row ? Response.json(row) : fail("기록을 찾을 수 없습니다.", 404);
}
