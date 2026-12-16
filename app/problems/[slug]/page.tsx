import { demoMode } from "@/lib/mode";
import { notFound } from "next/navigation";
import Link from "next/link";
import Markdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { ArrowLeft } from "lucide-react";
import { detail } from "@/lib/catalog";
import { viewer } from "@/lib/auth";
import { judgeReady } from "@/lib/queue";
import { Workspace } from "@/components/workspace";
import { Samples } from "@/components/samples";
import styles from "@/components/workspace.module.css";
export const metadata = { title: "문제 풀이" };
export default async function ProblemPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [p, user, enabled] = await Promise.all([
    detail(slug),
    viewer(),
    judgeReady(),
  ]);
  if (!p) notFound();
  return (
    <div className={styles.page}>
      <div className={styles.context}>
        <Link href="/problems">
          <ArrowLeft size={15} aria-hidden="true" />
          문제 목록
        </Link>
        <div className={styles.identity}>
          <span className="mono">#{p.number}</span>
          <h1>{p.title}</h1>
          <span className={styles.difficulty}>{p.difficulty}</span>
        </div>
      </div>
      <Workspace
        key={p.slug}
        slug={p.slug}
        demo={demoMode()}
        enabled={enabled}
        sampleContent={<Samples samples={p.samples} />}
        signed={!!user}
        owner={user?.id ?? "guest"}
      >
        <dl className={styles.specs}>
          <div>
            <dt>시간 제한</dt>
            <dd>{p.timeLimitMs} ms</dd>
          </div>
          <div>
            <dt>메모리 제한</dt>
            <dd>{p.memoryLimitMb} MB</dd>
          </div>
          <div>
            <dt>태그</dt>
            <dd>{p.tags.join(" · ")}</dd>
          </div>
        </dl>
        <article className={styles.prose}>
          <Markdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
            {p.statementMd}
          </Markdown>
        </article>
        <h2>공개 예제</h2>
        <Samples samples={p.samples} />
      </Workspace>
    </div>
  );
}
