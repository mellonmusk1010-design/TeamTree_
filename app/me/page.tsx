import Link from "next/link";
import { History } from "lucide-react";
import { viewer, authReady, signIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { personalHistory } from "@/lib/submissions";
import { verdictLabels } from "@/lib/contracts";
export default async function Me({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const user = await viewer();
  const list = user
    ? await personalHistory(user.id, (await searchParams).cursor)
    : null;
  const solved = user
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
      <div className="crumb">
        <History size={15} />
        풀이 활동
      </div>
      <h1>내 기록</h1>
      {!user ? (
        <div className="empty">
          <History />
          <h2>로그인하고 풀이 기록을 모아 보세요</h2>
          <p>
            {authReady()
              ? "GitHub 계정으로 제출한 문제와 판정을 확인할 수 있습니다."
              : "이 환경에서는 GitHub 로그인이 설정되지 않았습니다. 공개 문제를 읽고 이 기기에 코드를 저장할 수 있습니다."}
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
          <h2>해결한 문제 · {solved.length}</h2>
          {solved.length ? (
            <div className="tags">
              {solved.map((r) => (
                <Link href={"/problems/" + r.problem.slug} key={r.problem.slug}>
                  {r.problem.title}
                </Link>
              ))}
            </div>
          ) : (
            <p>아직 해결한 문제가 없습니다.</p>
          )}
          <h2>최근 제출</h2>
          {list?.items.length ? (
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>문제</th>
                    <th>언어</th>
                    <th>종류</th>
                    <th>판정</th>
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
                      </td>
                      <td>{s.language}</td>
                      <td>{s.mode === "SAMPLE" ? "공개 예제" : "공식 제출"}</td>
                      <td>
                        {s.verdict
                          ? verdictLabels[s.verdict]
                          : s.status === "QUEUED"
                            ? "대기 중"
                            : "채점 중"}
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
            <Link href={"/me?cursor=" + list.nextCursor}>이전 제출 보기</Link>
          )}
        </>
      )}
    </section>
  );
}
