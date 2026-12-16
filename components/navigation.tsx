"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function Navigation({ admin }: { admin: boolean }) {
  const path = usePathname();
  const links = [
    {
      href: "/problems",
      label: "문제 목록",
      active: path === "/" || path.startsWith("/problems"),
    },
    {
      href: "/submissions",
      label: "제출 기록",
      active: path === "/me" || path.startsWith("/submissions"),
    },
    ...(admin
      ? [
          {
            href: "/admin",
            label: "문제 관리",
            active: path === "/admin",
          },
        ]
      : []),
  ];
  return (
    <nav aria-label="주 메뉴">
      {links.map(({ href, label, active }) => (
        <Link href={href} key={href} aria-current={active ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
