import { z } from "zod";
export const fail = (error: string, status: number) =>
  Response.json({ error }, { status });
export async function readJson<T>(req: Request, schema: z.ZodType<T>) {
  if (
    req.headers.get("origin") &&
    req.headers.get("origin") !==
      new URL(process.env.AUTH_URL || req.url).origin
  )
    throw fail("요청 출처 오류", 403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    throw fail("JSON 요청이 필요합니다.", 415);
  const reader = req.body?.getReader();
  if (!reader) throw fail("본문이 없습니다.", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > 400000) {
      await reader.cancel();
      throw fail("본문이 너무 큽니다.", 413);
    }
    chunks.push(part.value);
  }
  try {
    return schema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch {
    throw fail("요청 필드를 확인하세요.", 400);
  }
}
