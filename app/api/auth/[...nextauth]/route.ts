import { handlers, authReady } from "@/lib/auth";
import type { NextRequest } from "next/server";
const disabled = () =>
  Response.json({ error: "GitHub 로그인 미설정" }, { status: 503 });
export const GET = (r: NextRequest) =>
  authReady() ? handlers.GET(r) : disabled();
export const POST = (r: NextRequest) =>
  authReady() ? handlers.POST(r) : disabled();
