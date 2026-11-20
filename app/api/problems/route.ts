import { catalog, filters } from "@/lib/catalog";
export async function GET(req: Request) {
  return Response.json(await catalog(filters(new URL(req.url).searchParams)));
}
