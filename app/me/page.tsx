import Link from "next/link";
import { viewer, authReady, signIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { demoMode } from "@/lib/mode";
import { history } from "@/lib/submissions";
import { verdictLabels } from "@/lib/contracts";
export const metadata = { title: "내 기록" };
export default async function Me({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const user = await viewer();
  const demo = demoMode();
  const list = await history(user?.id, (await searchParams).cursor);
  const solved =
    user && !demo
      ? await db.submission.findMany({
          where: {
            userId: user.id,
            mode: "OFFICIAL",
            verdict: "AC",
            problem: { isPublished: true },
          },
          distinct: ["problemId"],
          select: { problem: { select: { slug: true, title: true } } },
        })
      : [];
  return (
    <section className="container">
      <h1>내 기록</h1>
      {demo && (
        <p>
          시연 모드 — 실제 채점 서버 연결 전 ·{" "}
          {user ? "내 계정" : "이 브라우저의 게스트 세션"}에서 최근 7일간 요청한
          기록을 최대 20개까지 표시합니다. 코드는 실행되지 않습니다.
        </p>
      )}
      {!user && !demo ? (
        <div className="historyPrompt">
          <h2>
            {authReady()
              ? "GitHub 로그인이 필요합니다"
              : "로그인이 설정되지 않은 환경입니다"}
          </h2>
          <p>
            {authReady()
              ? "GitHub 계정으로 제출한 문제와 판정을 확인할 수 있습니다."
              : "공개 문제를 풀고 이 브라우저에 코드 초안을 저장할 수 있습니다."}
          </p>
          {authReady() ? (
            <form
              action={async () => {
                "use server";
                await signIn("github", { redirectTo: "/me" });
              }}
            >
              <button className="btn primary">GitHub 로그인</button>
            </form>
          ) : (
            <Link className="btn outline" href="/problems">
              문제 목록으로
            </Link>
          )}
        </div>
      ) : (
        <>
          <h2>최근 제출</h2>
          {list?.items.length ? (
            <div className="tablewrap">
              <table className="historyTable">
                <thead>
                  <tr>
                    <th>문제</th>
                    <th>판정</th>
                    <th>실행 시간 · 메모리</th>
                    <th>제출 시각</th>
                  </tr>
                </thead>
                <tbody>
                  {list.items.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link
                          className="problemLink"
                          href={"/submissions/" + s.id}
                        >
                          {s.problem.title}
                        </Link>
                        <small>
                          {s.language} ·{" "}
                          {s.mode === "SAMPLE"
                            ? "공개 예제"
                            : demo
                              ? "시연 제출"
                              : "공식 제출"}
                        </small>
                      </td>
                      <td>
                        {s.status === "DEMO"
                          ? "DEMO · 미실행"
                          : s.verdict
                            ? verdictLabels[s.verdict]
                            : s.status === "QUEUED"
                              ? "대기 중"
                              : "채점 중"}
                      </td>
                      <td>
                        {s.timeMs == null ? "—" : s.timeMs + " ms"} ·{" "}
                        {s.memoryKb == null ? "—" : s.memoryKb + " KB"}
                      </td>
                      <td>
                        {s.createdAt.toLocaleString("ko-KR", {
                          timeZone: "Asia/Seoul",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              {list
                ? "아직 제출한 코드가 없습니다."
                : "기록 위치를 찾을 수 없습니다."}
            </p>
          )}
          {list?.nextCursor && (
            <Link href={"/submissions?cursor=" + list.nextCursor}>
              이전 제출 보기
            </Link>
          )}
          {!demo && (
            <>
              <h2>해결한 문제 · {solved.length}</h2>
              {solved.length ? (
                <div className="tags">
                  {solved.map((r) => (
                    <Link
                      href={"/problems/" + r.problem.slug}
                      key={r.problem.slug}
                    >
                      {r.problem.title}
                    </Link>
                  ))}
                </div>
              ) : (
                <p>아직 해결한 문제가 없습니다.</p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
