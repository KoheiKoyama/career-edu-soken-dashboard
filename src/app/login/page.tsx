import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { getCurrentUser } from "@/lib/session";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getCurrentUser()) redirect("/");
  const { error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="relative w-full max-w-sm rounded-[28px] border-2 border-line bg-white p-8 text-center shadow-[0_6px_0_#D5EBDF]">
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 -rotate-2 whitespace-nowrap rounded-full bg-coral px-3.5 py-1.5 text-sm font-black text-[#6A2414]">おかえりなさい！</div>
        <h1 className="mt-2 text-2xl font-black text-brand">営業ダッシュボード</h1>
        <p className="mt-2 text-sm text-muted">社内メンバーのGoogleアカウントでログインしてください。</p>
        {error && (
          <p className="mt-4 rounded-2xl bg-coral-soft p-3 text-sm font-bold text-coral-ink">
            このアカウントはログインできません。管理者にユーザー登録を依頼してください。
          </p>
        )}
        <form
          className="mt-6"
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button className="w-full rounded-full bg-brand px-4 py-2.5 text-sm font-black text-white shadow-[0_4px_0_#0E4A37] hover:bg-brand-dark">
            Googleでログイン
          </button>
        </form>
      </div>
    </main>
  );
}
