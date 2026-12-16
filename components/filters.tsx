"use client";
import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { useEffect, useRef } from "react";
import { levels } from "@/lib/contracts";
import styles from "@/app/problems/catalog.module.css";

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
    function focusSearch(event: KeyboardEvent) {
      if (
        event.key !== "/" ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.isComposing
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input,select,textarea"))
      )
        return;
      event.preventDefault();
      ref.current?.focus();
    }
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);
  return (
    <Form
      action="/problems"
      className={styles.toolbar}
      role="search"
      aria-label="문제 찾기"
    >
      <label className={styles.search}>
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          name="query"
          aria-label="문제 검색"
          aria-keyshortcuts="/"
          placeholder="제목, 번호 또는 태그 검색"
          defaultValue={query}
          ref={ref}
        />
        <kbd aria-hidden="true">/</kbd>
      </label>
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
      <button className="btn primary" type="submit">
        검색
      </button>
      {(query || tag || difficulty) && (
        <Link
          className={styles.reset}
          href="/problems"
          aria-label="필터 초기화"
        >
          초기화
        </Link>
      )}
    </Form>
  );
}
