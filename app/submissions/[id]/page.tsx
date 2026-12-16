import { notFound } from "next/navigation";
import Link from "next/link";
import { viewer } from "@/lib/auth";
import { ownedResult } from "@/lib/submissions";
import { ResultPanel } from "@/components/result";
export const metadata = { title: "제출 상세" };
export default async function Submission({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await viewer();
  if (!user) notFound();
  const row = await ownedResult((await params).id, user);
  if (!row) notFound();
  return (
    <section className="container">
      <div className="crumb">
        <Link href="/me">내 기록</Link> / 제출 상세
      </div>
      <h1>{row.problem.title}</h1>
      <p>
        {row.language} ·{" "}
        {row.createdAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
      </p>
      <ResultPanel id={row.id} initial={row} />
    </section>
  );
}
