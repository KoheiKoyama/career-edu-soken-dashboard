import Link from "next/link";
import { signOut } from "@/auth";
import { requireUser } from "@/lib/session";
import { NavLinks } from "@/components/NavLinks";
import { Avatar } from "@/components/ui";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser();
  return (
    <div className="relative min-h-screen overflow-hidden pb-16">
      {/* 背景の飾り */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-10 top-32 h-36 w-36 rounded-full bg-mint" />
      <div aria-hidden="true" className="pointer-events-none absolute right-16 top-80 h-16 w-16 rounded-full bg-coral" />
      <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" className="pointer-events-none absolute left-[46%] top-24" fill="none" stroke="#E5735A" strokeWidth="2" strokeLinejoin="round">
        <path d="M12 3l2.2 5.6L20 10l-5.8 1.6L12 17l-2.2-5.4L4 10l5.8-1.4z" />
      </svg>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" className="pointer-events-none absolute right-[22%] top-48" fill="#F2D36B">
        <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7.1L12 17.3 5.8 21l1.6-7.1L2 9.2l7.1-.6z" />
      </svg>

      <header className="relative mx-auto max-w-[1320px] px-6 pt-5">
        <div className="flex flex-wrap items-center gap-4 rounded-full border-2 border-line bg-white py-2.5 pl-6 pr-3 shadow-[0_4px_0_#D5EBDF]">
          <Link href="/" className="text-xl font-black tracking-wide text-brand no-underline">
            営業ダッシュボード
          </Link>
          <NavLinks />
          <div className="ml-auto flex items-center gap-2.5">
            <Avatar name={me.name} size="md" />
            <span className="text-sm font-bold">
              {me.name}
              <span className="font-medium text-muted">（{me.role}）</span>
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button className="rounded-full border-2 border-line bg-bg px-3.5 py-1.5 text-[13px] font-bold text-ink-2 hover:bg-white">ログアウト</button>
            </form>
          </div>
        </div>
      </header>
      <main className="relative mx-auto max-w-[1320px] px-6 pt-8">{children}</main>
    </div>
  );
}
