"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, History, Settings2 } from "lucide-react";
export function Navigation({ admin }: { admin: boolean }) {
  const path = usePathname();
  const links = [
    {
      href: "/problems",
      label: "문제 목록",
      icon: BookOpen,
      active: path === "/" || path.startsWith("/problems"),
    },
    {
      href: "/me",
      label: "내 기록",
      icon: History,
      active: path === "/me" || path.startsWith("/submissions"),
    },
    ...(admin
      ? [
          {
            href: "/admin",
            label: "문제 관리",
            icon: Settings2,
            active: path === "/admin",
          },
        ]
      : []),
  ];
  return (
    <nav aria-label="주 메뉴">
      {links.map(({ href, label, icon: Icon, active }) => (
        <Link href={href} key={href} aria-current={active ? "page" : undefined}>
          <Icon size={16} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
