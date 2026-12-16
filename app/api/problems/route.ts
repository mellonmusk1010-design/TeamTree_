import { catalog, filters } from "@/lib/catalog";
export async function GET(req: Request) {
  try {
    return Response.json(await catalog(filters(new URL(req.url).searchParams)));
  } catch {
    return Response.json(
      { error: "문제 목록을 불러올 수 없습니다." },
      { status: 503 },
    );
  }
}
