"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { type Result, verdictLabels } from "@/lib/contracts";
export function ResultPanel({
  id,
  initial,
  onDone,
}: {
  id: string;
  initial?: Result;
  onDone?: (active: boolean) => void;
}) {
  const [row, setRow] = useState(initial),
    [error, setError] = useState("");
  useEffect(() => {
    if (initial?.status === "FINISHED" || initial?.status === "DEMO") return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      try {
        const response = await fetch("/api/submissions/" + id, {
          signal: abort.signal,
          cache: "no-store",
        });
        if (!response.ok) {
          setError("기록을 조회할 수 없습니다.");
          if (response.status === 401 || response.status === 404) {
            onDone?.(false);
            return;
          }
        } else {
          const next: Result = await response.json();
          setRow(next);
          setError("");
          if (next.status === "FINISHED" || next.status === "DEMO") {
            onDone?.(false);
            return;
          }
        }
      } catch {
        if (!abort.signal.aborted) setError("연결을 다시 시도합니다.");
      }
      if (!abort.signal.aborted) timer = setTimeout(tick, 2000);
    }
    void tick();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [id, initial?.status, onDone]);
  return (
    <div aria-live="polite">
      <strong>
        {row?.status === "DEMO"
          ? "DEMO · 코드 미실행"
          : row?.verdict
            ? row.verdict + " · " + verdictLabels[row.verdict]
            : row?.status === "RUNNING"
              ? "채점 중"
              : "대기 중"}
      </strong>
      {row && (
        <p>
          {row?.mode === "SAMPLE"
            ? "공개 예제"
            : row?.status === "DEMO"
              ? "시연 제출"
              : "공식 제출"}{" "}
          · 시간 {row?.timeMs == null ? "—" : row.timeMs + " ms"} · 메모리{" "}
          {row?.memoryKb == null ? "—" : row.memoryKb + " KB"}
        </p>
      )}
      {row?.status === "DEMO" && (
        <p>요청만 저장했습니다. 정답 여부는 판정하지 않았습니다.</p>
      )}
      {row?.errorSummary && <p>{row.errorSummary}</p>}
      {error && <p>{error}</p>}
      {onDone && <Link href={"/submissions/" + id}>제출 상세 보기</Link>}
    </div>
  );
}
