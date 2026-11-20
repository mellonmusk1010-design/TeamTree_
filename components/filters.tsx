"use client";
import Link from "next/link";
import { Search, RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import { levels } from "@/lib/contracts";
export function Filters({
  tags,
  query,
  difficulty,
  tag,
}: {
  tags: string[];
  query: string;
  difficulty: string;
  tag: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !["INPUT", "SELECT", "TEXTAREA"].includes(
          (e.target as HTMLElement)?.tagName,
        )
      ) {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return (
    <form action="/problems" className="filters">
      <div className="search">
        <Search size={17} />
        <input
          name="query"
          aria-label="문제 검색"
          placeholder="제목, 번호 또는 태그 검색"
          defaultValue={query}
          ref={ref}
        />
        <kbd>/</kbd>
      </div>
      <select aria-label="난이도" name="difficulty" defaultValue={difficulty}>
        <option value="">모든 난이도</option>
        {levels.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <select aria-label="태그" name="tag" defaultValue={tag}>
        <option value="">모든 태그</option>
        {tags.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <button className="btn outline">검색</button>
      {(query || tag || difficulty) && (
        <Link className="btn quiet" href="/problems" aria-label="필터 초기화">
          <RotateCcw size={15} />
        </Link>
      )}
    </form>
  );
}
