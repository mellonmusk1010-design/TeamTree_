import type { Metadata } from "next";
import Link from "next/link";
import { GitFork, Github } from "lucide-react";
import { Navigation } from "@/components/navigation";
import { authReady, signIn, signOut, viewer } from "@/lib/auth";
import "./globals.css";
import "katex/dist/katex.min.css";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "TeamTree · 문제 목록", template: "%s · TeamTree" },
  description: "팀로그 알고리즘 온라인 저지",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await viewer();
  return (
    <html lang="ko">
      <body>
        <a href="#main" className="skip">
          본문으로 이동
        </a>
        <header>
          <div className="bar">
            <Link href="/" className="brand">
              <span>
                <GitFork size={23} />
              </span>
              TeamTree
            </Link>
            <Navigation admin={!!user?.admin} />
            <div className="account">
              {user ? (
                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/" });
                  }}
                >
                  <button>{user.handle} · 로그아웃</button>
                </form>
              ) : authReady() ? (
                <form
                  action={async () => {
                    "use server";
                    await signIn("github", { redirectTo: "/me" });
                  }}
                >
                  <button>
                    <Github size={15} />
                    GitHub 로그인
                  </button>
                </form>
              ) : (
                <Link href="/me">
                  <Github size={15} />
                  로그인 안내
                </Link>
              )}
            </div>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer>
          <span>
            <GitFork size={14} /> TeamTree
          </span>
          <span>팀로그 · 선린인터넷고등학교</span>
        </footer>
      </body>
    </html>
  );
}
