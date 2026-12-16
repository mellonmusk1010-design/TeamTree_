import { detail } from "@/lib/catalog";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    const p = await detail((await ctx.params).slug);
    return p
      ? Response.json(p)
      : Response.json({ error: "문제를 찾을 수 없습니다." }, { status: 404 });
  } catch {
    return Response.json(
      { error: "문제를 불러올 수 없습니다." },
      { status: 503 },
    );
  }
}
