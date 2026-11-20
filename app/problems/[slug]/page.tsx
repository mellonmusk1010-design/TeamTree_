import { notFound } from "next/navigation";
import Link from "next/link";
import Markdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { ChevronRight, Clock3, MemoryStick } from "lucide-react";
import { detail } from "@/lib/catalog";
import { viewer } from "@/lib/auth";
import { judgeReady } from "@/lib/queue";
import { Workspace } from "@/components/workspace";
import { Samples } from "@/components/samples";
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
    <div className="workspacePage">
      <div className="crumb">
        <Link href="/problems">문제 목록</Link>
        <ChevronRight size={13} />
        <span className="mono">{p.number}</span>
      </div>
      <Workspace
        key={p.slug}
        slug={p.slug}
        enabled={enabled}
        sampleContent={<Samples samples={p.samples} />}
        signed={!!user}
        owner={user?.id ?? "guest"}
      >
        <div className="problemHead">
          <span className="level">
            <i data-level={p.difficulty} />
            {p.difficulty}
          </span>
          <span className="mono">#{p.number}</span>
        </div>
        <h1>{p.title}</h1>
        <div className="limits">
          <span>
            <Clock3 />
            {p.timeLimitMs} ms
          </span>
          <span>
            <MemoryStick />
            {p.memoryLimitMb} MB
          </span>
          {p.tags.join(" · ")}
        </div>
        <article>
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
