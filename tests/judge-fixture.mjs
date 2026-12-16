// 이 모듈은 통합 테스트의 자식 프로세스에만 주입한다. 사용자 코드를 실행하지 않는다.
if (
  process.env.TEAMTREE_INTEGRATION !== "1" ||
  process.env.JUDGE_URL !== "https://judge.invalid"
)
  throw Error("전용 테스트 환경이 필요합니다.");
const original = globalThis.fetch;
let lastInput = "";
globalThis.fetch = async (url, options) => {
  const address = new URL(url);
  if (address.origin !== "https://judge.invalid") return original(url, options);
  if (address.pathname === "/version")
    return Response.json({ version: "contract-fixture" });
  if (address.pathname === "/languages")
    return Response.json([
      { id: 1, name: "C (test)" },
      { id: 2, name: "Python (test)" },
      { id: 3, name: "Java (test)" },
    ]);
  if (options?.method === "POST") {
    const payload = JSON.parse(options.body);
    if (
      payload.enable_network !== false ||
      !payload.cpu_time_limit ||
      !payload.memory_limit ||
      !payload.max_file_size
    )
      throw Error("제한 누락");
    lastInput = payload.stdin;
    return Response.json({ token: "contract-token" });
  }
  return Response.json({
    status: { id: 3 },
    stdout: lastInput,
    time: "0.01",
    memory: 1024,
  });
};
