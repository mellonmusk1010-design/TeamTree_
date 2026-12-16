import { z } from "zod";

export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
export const levels = ["입문", "기초", "도전"] as const;
export const metadata = z.strictObject({
  number: z.int().min(1).max(999999),
  slug,
  title: z.string().trim().min(1).max(100),
  difficulty: z.enum(levels),
  tags: z.array(z.string().trim().min(1).max(32)).min(1).max(10),
  timeLimitMs: z.int().min(100).max(10000),
  memoryLimitMb: z.int().min(32).max(512),
});
export const submissionBody = z.strictObject({
  problemSlug: slug,
  language: z.enum(["C", "PYTHON", "JAVA"]),
  sourceCode: z
    .string()
    .refine((s) => s.trim().length > 0 && Buffer.byteLength(s) <= 65536),
});
export type Meta = z.infer<typeof metadata>;
export type Case = { order: number; input: string; expectedOutput: string };
export type PublicProblem = Meta & { statementMd: string; samples: Case[] };
export const verdictLabels = {
  AC: "정답",
  WA: "오답",
  TLE: "시간 초과",
  MLE: "메모리 초과",
  RE: "런타임 오류",
  CE: "컴파일 오류",
  SYSTEM_ERROR: "채점 시스템 오류",
};
export type Result = {
  id: string;
  status: "QUEUED" | "RUNNING" | "FINISHED" | "DEMO";
  verdict: keyof typeof verdictLabels | null;
  timeMs: number | null;
  memoryKb: number | null;
  errorSummary: string | null;
  mode: "OFFICIAL" | "SAMPLE";
};
