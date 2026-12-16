import type { Language, Verdict } from "../generated/prisma/client";
import type { Case } from "../lib/contracts";
import { judgeEnabled } from "../lib/mode";
export type Report = {
  verdict: Verdict;
  timeMs: number | null;
  memoryKb: number | null;
};
type Reply = {
  status?: { id: number };
  stdout?: string | null;
  time?: string | null;
  memory?: number | null;
};
export const normalize = (s: string) =>
  s.replace(/\r\n/g, "\n").replace(/\n+$/, "");
export function classify(
  reply: Reply,
  expected: string,
  memoryLimitKb: number,
): Report {
  const id = reply.status?.id;
  const time = reply.time == null ? NaN : Number(reply.time) * 1000;
  const timeMs =
    Number.isFinite(time) && time >= 0 && time <= 2147483647
      ? Math.round(time)
      : null;
  const memoryKb =
    typeof reply.memory === "number" &&
    Number.isSafeInteger(reply.memory) &&
    reply.memory >= 0 &&
    reply.memory <= 2147483647
      ? reply.memory
      : null;
  let verdict: Verdict = "SYSTEM_ERROR";
  if (id === 6) verdict = "CE";
  else if (id === 5) verdict = "TLE";
  else if (
    typeof id === "number" &&
    Number.isInteger(id) &&
    id >= 3 &&
    id <= 12
  ) {
    if (memoryKb !== null && memoryKb > memoryLimitKb) verdict = "MLE";
    else if (id === 3) {
      try {
        // Judge0의 줄바꿈이 포함된 Base64는 허용하되 손상된 바이트를 무시하지 않는다.
        const raw = reply.stdout ?? "";
        if (typeof raw !== "string")
          return { verdict: "SYSTEM_ERROR", timeMs, memoryKb };
        const encoded = raw.replace(/[\r\n]/g, "");
        const data = Buffer.from(encoded, "base64");
        if (data.toString("base64") !== encoded)
          return { verdict: "SYSTEM_ERROR", timeMs, memoryKb };
        const stdout = new TextDecoder("utf-8", { fatal: true }).decode(data);
        verdict = normalize(stdout) === normalize(expected) ? "AC" : "WA";
      } catch {
        verdict = "WA";
      }
    } else verdict = id === 4 ? "WA" : "RE";
  }
  return { verdict, timeMs, memoryKb };
}
export function judgeConfig() {
  if (!judgeEnabled()) throw Error("채점 비활성");
  const url = new URL(process.env.JUDGE_URL ?? "");
  const token = process.env.JUDGE_TOKEN;
  const languages = {
    C: Number(process.env.JUDGE_LANGUAGE_C),
    PYTHON: Number(process.env.JUDGE_LANGUAGE_PYTHON),
    JAVA: Number(process.env.JUDGE_LANGUAGE_JAVA),
  };
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    new Set(Object.values(languages)).size !== 3 ||
    !token ||
    Object.values(languages).some((n) => !Number.isSafeInteger(n) || n <= 0)
  )
    throw Error("채점 설정 오류");
  return { url, token, languages };
}
// 네트워크가 제거된 VM의 직렬 연결은 제출 전송에 시간이 걸린다.
// 별도 설정이 없거나 조회 요청이면 기존 5초를 유지한다.
export function transferTimeout(
  body: BodyInit | null | undefined,
  rate = process.env.JUDGE_UPLOAD_BYTES_PER_SECOND,
) {
  if (!rate || typeof body !== "string") return 5000;
  const bytesPerSecond = Number(rate);
  if (!Number.isSafeInteger(bytesPerSecond) || bytesPerSecond < 1024)
    throw Error("채점 전송 속도 설정 오류");
  return Math.min(
    600000,
    5000 + Math.ceil((Buffer.byteLength(body) * 1000) / bytesPerSecond),
  );
}
async function request(path: string, init: RequestInit = {}) {
  const { url, token } = judgeConfig();
  const res = await fetch(new URL(path, url), {
    ...init,
    redirect: "error",
    signal: AbortSignal.timeout(transferTimeout(init.body)),
    headers: { "X-Auth-Token": token, "Content-Type": "application/json" },
  });
  if (!res.ok) throw Error("채점 호스트 통신 오류");
  const reader = res.body?.getReader();
  if (!reader) throw Error("채점 응답 누락");
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > 512 * 1024) {
      await reader.cancel();
      throw Error("채점 응답 크기 초과");
    }
    parts.push(part.value);
  }
  const text = Buffer.concat(parts).toString("utf8");
  return path === "/version" ? text.trim() : JSON.parse(text);
}
export async function probe() {
  const [version, list, config] = await Promise.all([
    request("/version"),
    request("/languages"),
    request("/config_info"),
  ]);
  const ids = judgeConfig().languages;
  const patterns = { C: /^C(?:\s|$)/, PYTHON: /^Python\b/i, JAVA: /^Java\b/i };
  if (
    version !== "1.13.1" ||
    config?.maintenance_mode !== false ||
    config.enable_network !== false ||
    config.allow_enable_network !== false ||
    config.enable_callbacks !== false ||
    config.enable_additional_files !== false ||
    config.enable_command_line_arguments !== false ||
    config.enable_compiler_options !== false ||
    config.enable_wait_result !== false ||
    config.enable_batched_submissions !== false ||
    !Array.isArray(list) ||
    !(Object.keys(ids) as Language[]).every((lang) =>
      list.some(
        (item) => item.id === ids[lang] && patterns[lang].test(item.name),
      ),
    )
  )
    throw Error("채점 호스트 또는 언어 설정 오류");
  return { version };
}
export async function runCase(
  source: string,
  language: Language,
  limits: { timeLimitMs: number; memoryLimitMb: number },
  test: Case,
) {
  // 각 케이스를 보내기 직전에 정책 변경을 다시 확인한다.
  await probe();
  const seconds = limits.timeLimitMs / 1000,
    memory = limits.memoryLimitMb * 1024;
  const { token } = await request(
    "/submissions?base64_encoded=true&wait=false",
    {
      method: "POST",
      body: JSON.stringify({
        language_id: judgeConfig().languages[language],
        source_code: Buffer.from(source).toString("base64"),
        stdin: Buffer.from(test.input).toString("base64"),
        cpu_time_limit: seconds,
        wall_time_limit: seconds * 3 + 1,
        memory_limit: memory,
        max_file_size: 256,
        max_processes_and_or_threads: 64,
        enable_network: false,
      }),
    },
  );
  if (typeof token !== "string" || !/^[a-zA-Z0-9-]{1,100}$/.test(token))
    throw Error("작업 식별자 오류");
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 500));
    const reply: Reply = await request(
      "/submissions/" +
        token +
        "?base64_encoded=true&fields=status,stdout,time,memory",
    );
    if (reply.status?.id !== 1 && reply.status?.id !== 2)
      return classify(reply, test.expectedOutput, memory);
  }
  throw Error("채점 호스트 응답 지연");
}
export async function aggregate(
  cases: Case[],
  execute: (c: Case) => Promise<Report>,
): Promise<Report> {
  if (!cases.length || cases.length > 100) throw Error("케이스 수 오류");
  let timeMs: number | null = null,
    memoryKb: number | null = null;
  for (const c of cases) {
    const r = await execute(c);
    if (r.timeMs !== null) timeMs = Math.max(timeMs ?? 0, r.timeMs);
    if (r.memoryKb !== null) memoryKb = Math.max(memoryKb ?? 0, r.memoryKb);
    if (r.verdict !== "AC") return { ...r, timeMs, memoryKb };
  }
  return { verdict: "AC", timeMs, memoryKb };
}
