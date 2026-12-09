import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { accounts, opportunities } from "@/db/schema";
import { changeOppStage } from "@/app/actions";
import { AutoSubmitSelect } from "@/components/ActionForm";
import { AccountLink, Card, Empty, Person, StageBadge, Triple, TypeTag, filterCls, palette } from "@/components/ui";
import { fiscalYearOf, formatDate, fyLabel, todayJST } from "@/lib/dates";
import { yen } from "@/lib/format";
import { listUsers, sum, userName } from "@/lib/queries";
import { canEdit, requireUser } from "@/lib/session";
import { OPP_OPEN_STAGES, OPP_STAGES, OPP_TYPES } from "@/lib/options";

export const dynamic = "force-dynamic";

type SP = { view?: string; fy?: string; owner?: string; type?: string; closed?: string };

export default async function PipelinePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const me = await requireUser();
  const editable = canEdit(me);
  const [opps, accs, users] = await Promise.all([
    db.select().from(opportunities).orderBy(asc(opportunities.expectedCloseDate)),
    db.select().from(accounts),
    listUsers(),
  ]);
  const accName = new Map(accs.map((a) => [a.id, a.name]));
  const currentFy = fiscalYearOf(todayJST());

  let list = opps;
  if (sp.fy) list = list.filter((o) => o.fiscalYear === Number(sp.fy));
  if (sp.owner) list = list.filter((o) => o.ownerId === sp.owner);
  if (sp.type) list = list.filter((o) => o.type === sp.type);
  const stages = sp.closed ? OPP_STAGES : OPP_STAGES.filter((s) => s !== "受注" && s !== "失注");
  list = list.filter((o) => (stages as readonly string[]).includes(o.stage));
  const openCount = list.filter((o) => (OPP_OPEN_STAGES as string[]).includes(o.stage)).length;

  const view = sp.view === "list" ? "list" : "board";
  const qs = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/pipeline?${p.toString()}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-block -rotate-2 rounded-2xl border-2 border-line bg-white px-4 py-2 text-[15px] font-bold">進行中の案件は {openCount}件！</div>
          <h1 className="mt-3 text-[40px] font-black text-brand">パイプライン</h1>
        </div>
        <div className="flex gap-1.5 rounded-full border-2 border-line bg-white p-1.5">
          <Link href={qs({ view: "board" })} className={`rounded-full px-[18px] py-2 text-sm font-bold no-underline ${view === "board" ? "bg-brand text-white" : "text-ink-2 hover:bg-bg"}`}>カンバン</Link>
          <Link href={qs({ view: "list" })} className={`rounded-full px-[18px] py-2 text-sm font-bold no-underline ${view === "list" ? "bg-brand text-white" : "text-ink-2 hover:bg-bg"}`}>一覧</Link>
        </div>
      </div>

      <form action="/pipeline" className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="view" value={view} />
        <select name="fy" defaultValue={sp.fy ?? ""} className={filterCls}>
          <option value="">年度：すべて</option>
          {[currentFy - 1, currentFy, currentFy + 1, currentFy + 2].map((y) => <option key={y} value={y}>{fyLabel(y)}</option>)}
        </select>
        <select name="owner" defaultValue={sp.owner ?? ""} className={filterCls}>
          <option value="">担当：すべて</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <select name="type" defaultValue={sp.type ?? ""} className={filterCls}>
          <option value="">種別：すべて</option>
          {OPP_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <label className={`${filterCls} flex cursor-pointer items-center gap-1.5`}>
          <input type="checkbox" name="closed" value="1" defaultChecked={!!sp.closed} className="accent-brand" />受注・失注も表示
        </label>
        <button className="rounded-full bg-brand px-4 py-2 text-[13px] font-bold text-white hover:bg-brand-dark">絞り込む</button>
      </form>

      {view === "board" ? (
        <div className="flex gap-4 overflow-x-auto pb-2">
          {stages.map((s) => {
            const col = list.filter((o) => o.stage === s);
            const t = sum(col);
            return (
              <section key={s} className={`w-[300px] shrink-0 self-start rounded-3xl border-2 p-3.5 ${palette(s).panel}`}>
                <div className="flex items-center justify-between gap-2 px-1 pb-2.5">
                  <StageBadge stage={s} size="md" />
                  <span className="text-xs font-bold text-ink-2">{t.count}件</span>
                </div>
                <Triple schools={t.schools} seats={t.seats} amount={t.amount} className="px-1 pb-3 text-[13px] font-black" />
                <div className="flex flex-col gap-2.5">
                  {col.map((o) => (
                    <article key={o.id} className="rounded-[18px] border-2 border-line bg-white p-3.5 shadow-[0_3px_0_#D5EBDF]">
                      <AccountLink id={o.accountId} name={accName.get(o.accountId) ?? "?"} />
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-2">
                        <span>{o.name}</span>
                        <TypeTag type={o.type} />
                      </div>
                      <div className="mt-2.5 flex items-baseline justify-between gap-2">
                        <span className="text-lg font-black tabular-nums">{yen(o.amount)}</span>
                        <span className="text-[13px] font-bold tabular-nums text-ink-2">{o.seats.toLocaleString("ja-JP")}人</span>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-track">
                          <div className="h-full rounded-full bg-mint-mid" style={{ width: `${o.probability}%` }} />
                        </div>
                        <span className="text-xs font-black text-brand">確度 {o.probability}%</span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-muted">
                        <span>受注予定 {formatDate(o.expectedCloseDate)}</span>
                        <span className="font-bold text-ink-2"><Person name={userName(users, o.ownerId)} /></span>
                      </div>
                      {editable && (
                        <label className="mt-2.5 flex items-center gap-1.5 text-xs text-muted">
                          ステージ
                          <AutoSubmitSelect
                            action={changeOppStage.bind(null, o.id)}
                            name="stage"
                            defaultValue={o.stage}
                            options={OPP_STAGES}
                            className="w-full rounded-full border-2 border-line bg-bg px-2.5 py-1 text-xs font-bold text-ink"
                          />
                        </label>
                      )}
                    </article>
                  ))}
                  {col.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted">なし</p>}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <Card>
          {list.length === 0 ? <Empty>該当する案件はありません</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-separate border-spacing-0 text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    {["学校名", "案件名", "種別", "ステージ", "確度", "人数", "金額", "受注予定", "年度", "担当"].map((h, i) => (
                      <th key={h} className={`px-3 py-2 font-bold ${i >= 4 && i <= 6 ? "text-right" : ""}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {list.map((o) => {
                    const td = "border-t-2 border-dashed border-dash px-3 py-2.5";
                    return (
                      <tr key={o.id} className="hover:bg-bg/60">
                        <td className={td}><AccountLink id={o.accountId} name={accName.get(o.accountId) ?? "?"} /></td>
                        <td className={td}>{o.name}</td>
                        <td className={td}><TypeTag type={o.type} /></td>
                        <td className={td}><StageBadge stage={o.stage} /></td>
                        <td className={`${td} text-right`}>{o.probability}%</td>
                        <td className={`${td} text-right`}>{o.seats.toLocaleString("ja-JP")}人</td>
                        <td className={`${td} text-right font-black`}>{yen(o.amount)}</td>
                        <td className={td}>{formatDate(o.expectedCloseDate)}</td>
                        <td className={td}>{fyLabel(o.fiscalYear)}</td>
                        <td className={td}><Person name={userName(users, o.ownerId)} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
