"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="container">
      <h1>화면을 불러오지 못했습니다</h1>
      <button className="btn outline" onClick={reset}>
        다시 시도
      </button>
    </section>
  );
}
