"use client";
import { useState } from "react";
export function Publish({ slug, initial }: { slug: string; initial: boolean }) {
  const [value, setValue] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function change() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/admin/problems/" + slug, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !value }),
      });
      if (!r.ok) throw Error();
      setValue(!value);
    } catch {
      setError("저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="btn outline" disabled={busy} onClick={change}>
        {busy ? "저장 중…" : value ? "비공개로 변경" : "공개하기"}
      </button>
      <span role="status">{error}</span>
    </>
  );
}
