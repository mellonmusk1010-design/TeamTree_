import { notFound } from "next/navigation";
import { viewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { Publish } from "@/components/publish";
export const metadata = { title: "문제 관리" };
export default async function Admin() {
  if (!(await viewer())?.admin) notFound();
  const items = await db.problem.findMany({
    orderBy: { number: "asc" },
    select: { number: true, slug: true, title: true, isPublished: true },
  });
  return (
    <section className="container">
      <h1>문제 관리</h1>
      <p>본문과 테스트케이스는 운영자 가져오기 도구로 관리합니다.</p>
      <table>
        <thead>
          <tr>
            <th>번호</th>
            <th>문제</th>
            <th>공개 설정</th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.slug}>
              <td>{p.number}</td>
              <td>{p.title}</td>
              <td>
                <Publish slug={p.slug} initial={p.isPublished} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
