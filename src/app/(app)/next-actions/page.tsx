import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, nextActions } from "@/db/schema";
import { completeNextAction } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { AccountLink, Card, Empty, Person, StageBadge, Sub, Warn, checkCircleCls, filterCls } from "@/components/ui";
import { daysBetween, formatDate, todayJST } from "@/lib/dates";
import { listUsers, loadAccountRows, userName } from "@/lib/queries";
import { canEdit, requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function NextActionsPage({ searchParams }: { searchParams: Promise<{ owner?: string; sort?: string }> }) {
  const sp = await searchParams;
  const me = await requireUser();
  const editable = canEdit(me);
  const today = todayJST();
  const [nas, accs, users, rows] = await Promise.all([
    db.select().from(nextActions).where(eq(nextActions.done, false)).orderBy(asc(nextActions.dueDate)),
    db.select().from(accounts),
    listUsers(),
    loadAccountRows(),
  ]);
  const accName = new Map(accs.map((a) => [a.id, a.name]));
  let list = nas;
  if (sp.owner) list = list.filter((x) => x.ownerId === sp.owner);
  if (sp.sort === "owner")
    list = [...list].sort((a, b) => userName(users, a.ownerId).localeCompare(userName(users, b.ownerId), "ja") || a.dueDate.localeCompare(b.dueDate));
  const missing = rows.filter((r) => r.needsAction && (!sp.owner || r.ownerId === sp.owner));
  const overdue = list.filter((x) => x.dueDate < today).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-block -rotate-2 rounded-2xl border-2 border-line bg-white px-4 py-2 text-[15px] font-bold">
            {overdue > 0 ? `期限切れが ${overdue}件あるよ！` : "期限切れはなし、いい調子！"}
          </div>
          <h1 className="mt-3 text-[40px] font-black text-brand">ネクストアクション</h1>
        </div>
        <form action="/next-actions" className="flex flex-wrap items-center gap-2">
          <select name="owner" defaultValue={sp.owner ?? ""} className={filterCls}>
            <option value="">担当：すべて</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <select name="sort" defaultValue={sp.sort ?? ""} className={filterCls}>
            <option value="">並び順：期日</option>
            <option value="owner">並び順：担当者→期日</option>
          </select>
          <button className="rounded-full bg-brand px-4 py-2 text-[13px] font-bold text-white hover:bg-brand-dark">表示</button>
        </form>
      </div>

      {missing.length > 0 && (
        <section className="rounded-3xl border-2 border-coral bg-coral-soft px-6 py-5">
          <h2 className="mb-3 text-lg font-black text-coral-ink">ネクストアクション未設定のアカウント<Sub>{missing.length}件</Sub></h2>
          <ul className="flex flex-wrap gap-2 text-sm">
            {missing.map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-full border-2 border-coral bg-white px-3 py-1.5">
                <AccountLink id={r.id} name={r.name} />
                <StageBadge stage={r.currentStage} />
                <span className="text-xs font-bold text-ink-2">{userName(users, r.ownerId)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Card title={<>未完了<Sub>{list.length}件</Sub>{overdue > 0 && <span className="ml-2"><Warn>期限切れ {overdue}件</Warn></span>}</>}>
        {list.length === 0 ? <Empty>未完了のネクストアクションはありません</Empty> : (
          <ul>
            {list.map((x) => {
              const diff = daysBetween(today, x.dueDate);
              const late = diff < 0;
              return (
                <li key={x.id} className="flex flex-wrap items-center gap-3.5 border-t-2 border-dashed border-dash py-3">
                  {editable && (
                    <ActionForm action={completeNextAction.bind(null, x.id, x.accountId)}>
                      <button aria-label="完了にする" title="完了にする" className={checkCircleCls} />
                    </ActionForm>
                  )}
                  <span className={`w-36 whitespace-nowrap rounded-full px-3 py-1 text-center text-xs font-black tabular-nums ${late ? "bg-coral-soft text-coral-ink" : diff <= 3 ? "bg-[#FFF3CC] text-sun-ink" : "bg-mint-soft text-brand"}`}>
                    {formatDate(x.dueDate).slice(5)}・{late ? `${-diff}日超過` : diff === 0 ? "今日" : `あと${diff}日`}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold">
                      {x.content}
                      {x.source !== "手入力" && <span className="ml-1.5 rounded-full bg-sky-soft px-2 py-0.5 text-[11px] font-bold text-sky-ink">自動</span>}
                    </div>
                    <AccountLink id={x.accountId} name={accName.get(x.accountId) ?? "?"} />
                  </div>
                  <span className="text-sm font-bold text-ink-2"><Person name={userName(users, x.ownerId)} /></span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted">
          追加・編集は各<Link href="/#accounts" className="font-bold text-brand underline">アカウント</Link>の詳細画面から行います。完了にすると、そのアカウントのアクティビティに記録されます。
        </p>
      </Card>
    </div>
  );
}
