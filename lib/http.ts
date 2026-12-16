import { z } from "zod";
export const fail = (error: string, status: number) =>
  Response.json({ error }, { status });
export async function readJson<T>(req: Request, schema: z.ZodType<T>) {
  const origin = req.headers.get("origin");
  const localHost = req.headers.get("host") ?? "";
  // Next.js가 루프백 주소를 localhost로 정규화해도 브라우저가 사용한 포트와 호스트를 함께 검사한다.
  const expected = process.env.AUTH_URL
    ? new URL(process.env.AUTH_URL).origin
    : /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(localHost)
      ? new URL(req.url).protocol + "//" + localHost
      : new URL(req.url).origin;
  if (origin && origin !== expected) throw fail("요청 출처 오류", 403);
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
