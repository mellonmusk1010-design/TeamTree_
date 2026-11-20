"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Editor, { loader } from "@monaco-editor/react";
import {
  Code2,
  Play,
  ArrowUpRight,
  Terminal,
  GripVertical,
} from "lucide-react";
import { Button } from "./ui/button";
import { ResultPanel } from "./result";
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
  onEdit,
}: {
  slug: string;
  owner: string;
  lang: Lang;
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
  const [saved, setSaved] = useState("브라우저 초안");
  useEffect(() => {
    onEdit(value);
  }, [onEdit, value]);
  return (
    <>
      <div className="filename">
        <Code2 size={14} />
        {language.file}
        <span>{saved}</span>
      </div>
      <Editor
        height="410px"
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
            setSaved("이 기기에 저장됨");
          } catch {
            setSaved("초안 저장 실패");
          }
        }}
      />
    </>
  );
}
export function Workspace({
  slug,
  owner,
  enabled,
  signed,
  sampleContent,
  children,
}: {
  slug: string;
  owner: string;
  enabled: boolean;
  signed: boolean;
  sampleContent: React.ReactNode;
  children: React.ReactNode;
}) {
  const [lang, setLang] = useState<Lang>("PYTHON"),
    [mobile, setMobile] = useState("statement"),
    [width, setWidth] = useState(49);
  const [posting, setPosting] = useState(false),
    [id, setId] = useState(""),
    [error, setError] = useState(""),
    [active, setActive] = useState(false);
  const [panel, setPanel] = useState("result");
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
  const disabled = !enabled || !signed || posting || active;
  return (
    <>
      <div className="mobileTabs">
        {[
          ["statement", "문제 설명"],
          ["editor", "코드 편집기"],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={mobile === key}
            onClick={() => setMobile(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className="split"
        data-mobile={mobile}
        ref={split}
        style={{ "--split": width + "%" } as React.CSSProperties}
      >
        <section className="statement">{children}</section>
        <div
          className="handle"
          role="separator"
          aria-label="문제 영역 너비"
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
        <section className="editorPane">
          <div className="editHead">
            <h2>
              <Code2 />
              코드 편집기
            </h2>
            <select
              aria-label="작성 언어"
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
            >
              {Object.entries(languages).map(([v, l]) => (
                <option key={v} value={v}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <Draft key={lang} {...{ slug, owner, lang, onEdit }} />
          <div className="actions">
            <Button
              variant="outline"
              disabled={disabled}
              onClick={() => submit(true)}
            >
              <Play size={14} />
              예제 실행
            </Button>
            <Button disabled={disabled} onClick={() => submit(false)}>
              제출
              <ArrowUpRight size={15} />
            </Button>
          </div>
          <section className="output">
            <div className="panelSwitch" aria-label="편집기 하단 패널">
              <button
                aria-pressed={panel === "result"}
                onClick={() => setPanel("result")}
              >
                <Terminal size={15} />
                실행 결과
              </button>
              <button
                aria-pressed={panel === "sample"}
                onClick={() => setPanel("sample")}
              >
                예제 입출력
              </button>
            </div>
            <div hidden={panel !== "sample"}>{sampleContent}</div>
            <div aria-live="polite" hidden={panel !== "result"}>
              {error && <p role="alert">{error}</p>}
              {id ? (
                <ResultPanel key={id} id={id} onDone={setActive} />
              ) : (
                <p>
                  {!enabled
                    ? "채점 서버 미구축 · 시연 모드"
                    : !signed
                      ? "로그인 후 실행할 수 있습니다."
                      : posting
                        ? "요청을 보내는 중…"
                        : "실행 결과가 여기에 표시됩니다."}
                </p>
              )}
            </div>
          </section>
        </section>
      </div>
    </>
  );
}
