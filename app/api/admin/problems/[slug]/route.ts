import { z } from "zod";
import { viewer } from "@/lib/auth";
import { fail, readJson } from "@/lib/http";
import { db } from "@/lib/db";
export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await viewer();
    if (!user?.admin)
      return fail("운영자 권한이 필요합니다.", user ? 403 : 401);
    const data = await readJson(
      req,
      z.strictObject({ isPublished: z.boolean() }),
    );
    const result = await db.problem.updateMany({
      where: { slug: (await ctx.params).slug },
      data,
    });
    return result.count
      ? Response.json(data)
      : fail("문제를 찾을 수 없습니다.", 404);
  } catch (e) {
    return e instanceof Response ? e : fail("저장 실패", 503);
  }
}
