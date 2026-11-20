import Link from "next/link";
import { BookOpen, ChevronLeft, ChevronRight, Database } from "lucide-react";
import { filters, catalog } from "@/lib/catalog";
import { viewer } from "@/lib/auth";
import { db, databaseConfigured } from "@/lib/db";
import { Filters } from "@/components/filters";
export default async function Problems({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams))
    if (typeof v === "string") params.set(k, v);
  const f = filters(params);
  const [{ items, total, tags, pages }, user] = await Promise.all([
    catalog(f),
    viewer(),
  ]);
  const records = user
    ? await db.submission.findMany({
        where: {
          userId: user.id,
          mode: "OFFICIAL",
          problem: { slug: { in: items.map((p) => p.slug) } },
        },
        select: { verdict: true, problem: { select: { slug: true } } },
      })
    : [];
  const attempted = new Set(records.map((r) => r.problem.slug)),
    solved = new Set(
      records.filter((r) => r.verdict === "AC").map((r) => r.problem.slug),
    );
  function page(n: number) {
    const q = new URLSearchParams(params);
    q.set("page", String(n));
    return "/problems?" + q;
  }
  return (
    <section className="container">
      <div className="crumb">
        <BookOpen size={15} /> 문제 보관함
      </div>
      <div className="titleline">
        <h1>문제 목록</h1>
        <span className="mode">
          <i />
          {databaseConfigured() ? "공개 문제" : "공개 파일 시연"}
        </span>
      </div>
      <Filters {...f} tags={tags} />
      <div className="listmeta">
        <b>검색 결과</b>
        <span>{total}문제</span>
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>번호</th>
              <th>문제 제목</th>
              <th>난이도</th>
              <th>태그</th>
              <th>내 풀이 상태</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.slug}>
                <td className="mono">{p.number}</td>
                <td>
                  <Link className="problemLink" href={"/problems/" + p.slug}>
                    {p.title}
                    <ChevronRight size={15} />
                  </Link>
                </td>
                <td>
                  <span className="level">
                    <i data-level={p.difficulty} />
                    {p.difficulty}
                  </span>
                </td>
                <td>
                  <div className="tags">
                    {p.tags.map((t) => (
                      <Link
                        key={t}
                        href={"/problems?tag=" + encodeURIComponent(t)}
                      >
                        {t}
                      </Link>
                    ))}
                  </div>
                </td>
                <td className="subtle">
                  {user
                    ? solved.has(p.slug)
                      ? "해결"
                      : attempted.has(p.slug)
                        ? "시도함"
                        : "미시도"
                    : "로그인 필요"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!items.length && (
        <div className="empty">
          <Database />
          <h2>검색 결과가 없습니다</h2>
          <Link href="/problems">전체 문제 보기</Link>
        </div>
      )}
      <div className="pager">
        {f.page > 1 ? (
          <Link aria-label="이전 페이지" href={page(f.page - 1)}>
            <ChevronLeft />
          </Link>
        ) : (
          <button aria-label="이전 페이지" disabled>
            <ChevronLeft />
          </button>
        )}
        <span>
          {f.page} / {pages}
        </span>
        {f.page < pages ? (
          <Link aria-label="다음 페이지" href={page(f.page + 1)}>
            <ChevronRight />
          </Link>
        ) : (
          <button aria-label="다음 페이지" disabled>
            <ChevronRight />
          </button>
        )}
      </div>
    </section>
  );
}
