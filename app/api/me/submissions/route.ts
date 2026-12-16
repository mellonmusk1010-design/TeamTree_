import { viewer } from "@/lib/auth";
import { personalHistory } from "@/lib/submissions";
import { fail } from "@/lib/http";
export async function GET(req: Request) {
  const user = await viewer();
  if (!user) return fail("로그인이 필요합니다.", 401);
  const list = await personalHistory(
    user.id,
    new URL(req.url).searchParams.get("cursor") ?? undefined,
  );
  return list ? Response.json(list) : fail("잘못된 커서입니다.", 400);
}
