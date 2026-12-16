"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Editor, { loader } from "@monaco-editor/react";
import { Play, GripVertical } from "lucide-react";
import { Button } from "./ui/button";
import { ResultPanel } from "./result";
import styles from "./workspace.module.css";
loader.config({ paths: { vs: "/monaco/vs" } });
const languages = {
  PYTHON: {
    label: "Python",
    id: "python",
    file: "main.py",
    initial: "# 여기에 풀이를 작성하세요.\n",
  },
  C: {
    label: "C",
    id: "c",
    file: "main.c",
    initial: "#include <stdio.h>\n\nint main(void) {\n    return 0;\n}\n",
  },
  JAVA: {
    label: "Java",
    id: "java",
    file: "Main.java",
    initial:
      "public class Main {\n    public static void main(String[] args) {\n    }\n}\n",
  },
};
type Lang = keyof typeof languages;
function Draft({
  slug,
  owner,
  lang,
  onSaveStatus,
  onEdit,
}: {
  slug: string;
  owner: string;
  lang: Lang;
  onSaveStatus: (status: string) => void;
  onEdit: (s: string) => void;
}) {
  const language = languages[lang],
    key = ["teamtree", owner, slug, lang].join("/");
  const [value] = useState(() => {
    try {
      return localStorage.getItem(key) ?? language.initial;
    } catch {
      return language.initial;
    }
  });
  useEffect(() => {
    onEdit(value);
  }, [onEdit, value]);
  return (
    <div className={styles.surface}>
      <Editor
        height="100%"
        path={key + "/" + language.file}
        defaultLanguage={language.id}
        defaultValue={value}
        loading="편집기 여는 중…"
        options={{
          fontSize: 14,
          minimap: { enabled: false },
          automaticLayout: true,
          scrollBeyondLastLine: false,
          tabSize: 4,
          accessibilitySupport: "auto",
          ariaLabel: "풀이 코드",
          padding: { top: 14 },
          fixedOverflowWidgets: true,
        }}
        onChange={(v) => {
          const s = v ?? "";
          onEdit(s);
          try {
            localStorage.setItem(key, s);
            onSaveStatus("이 기기에 저장됨");
          } catch {
            onSaveStatus("초안 저장 실패");
          }
        }}
      />
    </div>
  );
}
export function Workspace({
  slug,
  owner,
  enabled,
  demo,
  signed,
  sampleContent,
  children,
}: {
  slug: string;
  owner: string;
  enabled: boolean;
  demo: boolean;
  signed: boolean;
  sampleContent: React.ReactNode;
  children: React.ReactNode;
}) {
  const [lang, setLang] = useState<Lang>("PYTHON"),
    [mobile, setMobile] = useState("statement"),
    [width, setWidth] = useState(44);
  const [posting, setPosting] = useState(false),
    [id, setId] = useState(""),
    [error, setError] = useState(""),
    [active, setActive] = useState(false);
  const [panel, setPanel] = useState(enabled ? "result" : "sample");
  const [saved, setSaved] = useState("브라우저 초안");
  const code = useRef(""),
    lock = useRef(false),
    split = useRef<HTMLDivElement>(null);
  const onEdit = useCallback((s: string) => {
    code.current = s;
  }, []);
  async function submit(sample: boolean) {
    if (lock.current || active) return;
    lock.current = true;
    setPosting(true);
    setId("");
    setPanel("result");
    setError("");
    try {
      const res = await fetch(
        sample ? "/api/sample-runs" : "/api/submissions",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            problemSlug: slug,
            language: lang,
            sourceCode: code.current,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      setId(data.id);
      setActive(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "제출 실패");
    } finally {
      lock.current = false;
      setPosting(false);
    }
  }
  const unavailable = demo
    ? ""
    : !enabled
      ? "채점 서버 연결 불가"
      : !signed
        ? "로그인 후 실행할 수 있습니다."
        : "";
  const disabled = Boolean(unavailable) || posting || active;
  return (
    <>
      <div className={styles.mobileTabs} role="group" aria-label="풀이 화면">
        {[
          ["statement", "문제 설명"],
          ["editor", "코드 편집기"],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={mobile === key}
            aria-controls={key + "-pane"}
            onClick={() => setMobile(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className={styles.split}
        data-mobile={mobile}
        ref={split}
        style={{ "--split": width + "%" } as React.CSSProperties}
      >
        <section
          className={styles.statement}
          id="statement-pane"
          aria-label="문제 본문"
          tabIndex={0}
        >
          {children}
        </section>
        <div
          className={styles.handle}
          role="separator"
          aria-label="문제 영역 너비"
          aria-controls="statement-pane"
          aria-valuetext={Math.round(width) + "%"}
          aria-orientation="vertical"
          aria-valuenow={width}
          aria-valuemin={30}
          aria-valuemax={69}
          tabIndex={0}
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
              e.preventDefault();
              setWidth((w) =>
                Math.max(
                  30,
                  Math.min(69, w + (e.key === "ArrowRight" ? 2 : -2)),
                ),
              );
            }
          }}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (
              e.currentTarget.hasPointerCapture(e.pointerId) &&
              split.current
            ) {
              const box = split.current.getBoundingClientRect();
              setWidth(
                Math.max(
                  30,
                  Math.min(69, (100 * (e.clientX - box.left)) / box.width),
                ),
              );
            }
          }}
        >
          <GripVertical size={14} />
        </div>
        <section
          className={styles.editor}
          id="editor-pane"
          aria-label="코드 편집기"
        >
          <div className={styles.editorBar}>
            <span className={styles.file}>{languages[lang].file}</span>
            <span className={styles.saved}>{saved}</span>
            <select
              aria-label="작성 언어"
              value={lang}
              onChange={(event) => {
                setLang(event.target.value as Lang);
                setSaved("브라우저 초안");
              }}
            >
              {Object.entries(languages).map(([key, language]) => (
                <option key={key} value={key}>
                  {language.label}
                </option>
              ))}
            </select>
          </div>
          <Draft
            key={lang}
            {...{ slug, owner, lang, onEdit }}
            onSaveStatus={setSaved}
          />
          <div className={styles.actions}>
            {demo && (
              <span className={styles.availability}>
                시연 모드 — 실제 채점 서버 연결 전
              </span>
            )}
            {unavailable && (
              <span id="judge-state" className={styles.availability}>
                {unavailable}
              </span>
            )}
            <Button
              variant="outline"
              disabled={disabled}
              aria-describedby={unavailable ? "judge-state" : undefined}
              onClick={() => submit(true)}
            >
              <Play size={14} />
              {demo ? "예제 시연" : "예제 실행"}
            </Button>
            <Button
              disabled={disabled}
              aria-describedby={unavailable ? "judge-state" : undefined}
              onClick={() => submit(false)}
            >
              {demo ? "시연 제출" : "제출"}
            </Button>
          </div>
          <section className={`output ${styles.output}`} aria-label="실행 정보">
            <div
              className={styles.switcher}
              role="group"
              aria-label="편집기 하단 패널"
            >
              <button
                aria-pressed={panel === "result"}
                aria-controls="result-panel"
                onClick={() => setPanel("result")}
              >
                실행 결과
              </button>
              <button
                aria-pressed={panel === "sample"}
                aria-controls="sample-panel"
                onClick={() => setPanel("sample")}
              >
                예제 입출력
              </button>
            </div>
            <div
              className={styles.panelBody}
              id="sample-panel"
              hidden={panel !== "sample"}
            >
              {sampleContent}
            </div>
            <div
              className={styles.panelBody}
              id="result-panel"
              aria-live="polite"
              hidden={panel !== "result"}
            >
              {error && <p role="alert">{error}</p>}
              {error ? null : id ? (
                <ResultPanel key={id} id={id} onDone={setActive} />
              ) : (
                <p>
                  {posting
                    ? "요청을 보내는 중…"
                    : "아직 실행한 기록이 없습니다."}
                </p>
              )}
            </div>
          </section>
        </section>
      </div>
    </>
  );
}
