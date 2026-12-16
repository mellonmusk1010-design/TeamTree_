import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { filters, catalog } from "@/lib/catalog";
import { viewer } from "@/lib/auth";
import { demoMode } from "@/lib/mode";
import { db } from "@/lib/db";
import { Filters } from "@/components/filters";
import styles from "./catalog.module.css";

export default async function Problems({
  searchParams,
  home = false,
}: {
  home?: boolean;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams))
    if (typeof v === "string") params.set(k, v);
  const f = filters(params);
  const [{ items, total, tags, pages }, user] = await Promise.all([
    catalog(f, home),
    viewer(),
  ]);

  function page(n: number) {
    const q = new URLSearchParams(params);
    q.set("page", String(n));
    return (home ? "/?" : "/problems?") + q;
  }
  if (f.page > pages) redirect(page(pages));

  const demo = demoMode();
  const starter = items.find((p) => p.difficulty === "입문") ?? items[0];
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
  function tagLinks(problemTags: string[]) {
    return problemTags.map((tag) => {
      const q = new URLSearchParams(params);
      q.delete("page");
      q.set("tag", tag);
      return (
        <Link key={tag} href={"/problems?" + q}>
          {tag}
        </Link>
      );
    });
  }
  const filtered = Boolean(f.query || f.difficulty || f.tag);
  return (
    <section
      className={"container " + styles.catalog}
      aria-labelledby="catalog-title"
    >
      <div className={styles.heading}>
        <h1 id="catalog-title">문제 목록</h1>
        {demo && <span className={styles.demo}>시연 모드 · 코드 미실행</span>}
      </div>
      {home && (
        <div className={styles.intro}>
          <p>
            팀로그 알고리즘 온라인 저지 · C, Python, Java로 문제를 풀어 보세요.
          </p>
          {starter && (
            <Link href={"/problems/" + starter.slug}>
              {starter.difficulty} 문제 풀기 →
            </Link>
          )}
        </div>
      )}
      <Filters
        key={[f.query, f.difficulty, f.tag].join("/")}
        {...f}
        tags={tags}
      />
      <p className={styles.count}>
        {filtered ? "검색 결과" : home ? "최근 등록순 · 전체" : "전체"}{" "}
        <strong>{total}</strong>문제
      </p>
      <table className={styles.table} aria-label="문제 목록">
        <thead>
          <tr>
            <th scope="col" className={styles.number}>
              번호
            </th>
            <th scope="col">제목</th>
            <th scope="col" className={styles.levelColumn}>
              난이도
            </th>
            <th scope="col" className={styles.tagColumn}>
              태그
            </th>
            {user && (
              <th scope="col" className={styles.statusColumn}>
                내 풀이
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((p) => {
            const state = solved.has(p.slug)
              ? "해결"
              : attempted.has(p.slug)
                ? "시도함"
                : "미시도";
            const links = tagLinks(p.tags);
            return (
              <tr key={p.slug}>
                <td className={styles.number}>{p.number}</td>
                <td className={styles.problem}>
                  <Link
                    href={"/problems/" + p.slug}
                    className={styles.problemTitle}
                  >
                    {p.title}
                  </Link>
                  <div className={styles.compactMeta}>
                    {user && <span>{state}</span>}
                    {links}
                  </div>
                </td>
                <td>
                  <span className={styles.level}>
                    <span
                      aria-hidden="true"
                      className={styles.steps}
                      data-level={p.difficulty}
                    >
                      <i />
                      <i />
                      <i />
                    </span>
                    {p.difficulty}
                  </span>
                </td>
                <td className={styles.tagColumn}>
                  <div className={styles.tags}>{links}</div>
                </td>
                {user && <td className={styles.statusColumn}>{state}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!items.length && (
        <div className={styles.empty}>
          <h2>
            {filtered ? "검색 결과가 없습니다" : "공개된 문제가 없습니다"}
          </h2>
          {filtered && <Link href="/problems">필터 초기화</Link>}
        </div>
      )}
      <nav className={styles.pager} aria-label="문제 목록 페이지">
        {f.page > 1 ? (
          <Link aria-label="이전 페이지" href={page(f.page - 1)}>
            <ChevronLeft size={16} />
          </Link>
        ) : (
          <button aria-label="이전 페이지" disabled>
            <ChevronLeft size={16} />
          </button>
        )}
        <span>
          {f.page} / {pages}
        </span>
        {f.page < pages ? (
          <Link aria-label="다음 페이지" href={page(f.page + 1)}>
            <ChevronRight size={16} />
          </Link>
        ) : (
          <button aria-label="다음 페이지" disabled>
            <ChevronRight size={16} />
          </button>
        )}
      </nav>
    </section>
  );
}
