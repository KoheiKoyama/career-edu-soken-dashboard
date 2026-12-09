"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "トップ" },
  { href: "/pipeline", label: "パイプライン" },
  { href: "/next-actions", label: "ネクストアクション" },
  { href: "/settings", label: "設定" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="ml-3 flex flex-wrap gap-1.5">
      {links.map((l) => {
        const active = l.href === "/" ? path === "/" || path.startsWith("/accounts") : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-full px-5 py-2.5 text-[15px] font-bold no-underline ${active ? "bg-brand text-white" : "text-ink-2 hover:bg-bg"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
