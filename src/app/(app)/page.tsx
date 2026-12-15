import Link from "next/link";
import { contractEndDate, daysBetween, fiscalYearOf, formatDate, fyLabel, todayJST } from "@/lib/dates";
import { pct, yen, yenShort } from "@/lib/format";
import { loadAccountRows, loadDashboard, userName, type Sum } from "@/lib/queries";
import { runDailyJobs } from "@/lib/domain";
import { canEdit, getCurrentUser } from "@/lib/session";
import { OPP_STAGES, ENG_STATUSES } from "@/lib/options";
import { AccountLink, Card, Empty, Kpi, StageBadge, Sticker, Sub, Triple, TypeTag, Warn, filterCls, palette, primaryBtnCls } from "@/components/ui";

export const dynamic = "force-dynamic";

type SP = { fy?: string; q?: string; owner?: string; stage?: string; focus?: string; alert?: string; sort?: string; has?: string };

/** 「更新まで○日」タグを出す・「更新が近い」で絞り込む日数（更新案件の自動作成と同じ6か月） */
const RENEW_SOON_DAYS = 183;

const n = (v: number) => v.toLocaleString("ja-JP");

export default async function TopPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  // 日次ジョブ（契約終了・更新案件作成）は Cron でも動くが、念のため表示時にも実行（何度実行しても同じ結果）
  await runDailyJobs();

  const today = todayJST();
  const currentFy = fiscalYearOf(today);
  const fy = Number(sp.fy) || currentFy;
  const [d, rows, me] = await Promise.all([loadDashboard(fy), loadAccountRows(), getCurrentUser()]);

  const target = d.targetSeats;
  const ratio = (v: number) => (target ? v / target : null);

  // アカウント一覧の絞り込み
  let list = rows;
  if (sp.q) list = list.filter((r) => r.name.includes(sp.q!) || (r.city ?? "").includes(sp.q!));
  if (sp.owner) list = list.filter((r) => r.ownerId === sp.owner);
  if (sp.stage) list = list.filter((r) => r.currentStage === sp.stage);
  if (sp.focus) list = list.filter((r) => r.focus);
  if (sp.alert === "overdue") list = list.filter((r) => r.overdue);
  if (sp.alert === "noaction") list = list.filter((r) => r.needsAction);
  if (sp.alert === "focus") list = list.filter((r) => r.focusExpired);
  if (sp.sort === "due")
    list = [...list].sort((a, b) => (a.nextAction?.dueDate ?? "9999").localeCompare(b.nextAction?.dueDate ?? "9999"));
  if (sp.sort === "amount") list = [...list].sort((a, b) => b.activeAmount - a.activeAmount);
  if (sp.sort === "pipeline") list = [...list].sort((a, b) => b.openAmount - a.openAmount);
  if (sp.sort === "renew")
    list = [...list].sort((a, b) => (a.activeEnd ?? "9999").localeCompare(b.activeEnd ?? "9999"));
  if (sp.has === "eng") list = list.filter((r) => r.activeEngs.length > 0);
  if (sp.has === "opp") list = list.filter((r) => r.openOpps.length > 0);
  if (sp.has === "renew") list = list.filter((r) => r.activeEnd && daysBetween(today, r.activeEnd) <= RENEW_SOON_DAYS);

  const overdueCount = rows.filter((r) => r.overdue).length;
  const noActionCount = rows.filter((r) => r.needsAction).length;
  const focusExpiredCount = rows.filter((r) => r.focusExpired).length;
  const fyOptions = [currentFy - 1, currentFy, currentFy + 1, currentFy + 2];
  const filtered = !!(sp.q || sp.owner || sp.stage || sp.focus || sp.alert || sp.sort || sp.has);

  return (
    <div className="flex flex-col gap-6">
      {/* タイトルと年度切り替え */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-block -rotate-2 rounded-2xl border-2 border-line bg-white px-4 py-2 text-[15px] font-bold">
            おつかれさま！今日もいっしょにがんばろう
          </div>
          <h1 className="mt-3 text-[40px] font-black text-brand">{fyLabel(fy)}の進み具合</h1>
        </div>
        <div className="flex gap-1.5 rounded-full border-2 border-line bg-white p-1.5">
          {fyOptions.map((y) => (
            <Link
              key={y}
              href={`/?fy=${y}`}
              className={`rounded-full px-4 py-2 text-sm font-bold no-underline ${y === fy ? "bg-brand text-white" : "text-ink-2 hover:bg-bg"}`}
            >
              {fyLabel(y)}
            </Link>
          ))}
        </div>
      </div>

      {/* 目標（契約人数）に対する進捗 */}
      <section className="relative rounded-[28px] border-2 border-line bg-white px-8 py-7 shadow-[0_6px_0_#D5EBDF]">
        {target != null && <Sticker className="absolute -top-4 right-7 rotate-[4deg]">#目標達成率 {pct(ratio(d.won.seats))}</Sticker>}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Big label="目標契約人数" value={target != null ? n(target) : "未設定"} unit={target != null ? "人" : ""} sub={target == null ? <Link href="/settings" className="font-bold text-brand underline">設定で入力する</Link> : `${fyLabel(fy)}（4月〜3月）`} />
          <Big label="受注済み" value={n(d.won.seats)} unit="人" tone="text-brand" />
          <Big label="手堅い見通し（受注済み＋Binary）" value={n(d.firm.seats)} unit="人" sub={`見通しベース達成率 ${pct(ratio(d.firm.seats))}`} />
          <Big label="目標までのこり" value={target != null ? n(Math.max(target - d.won.seats, 0)) : "—"} unit={target != null ? "人" : ""} tone="text-alert" sub={target != null ? `見通しとの差 ${n(Math.max(target - d.firm.seats, 0))}人` : undefined} />
        </div>
        <TargetBar target={target} won={d.won.seats} binary={d.binary.seats} all={d.all.seats} />
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon="check" tone="mint" label="受注済み（金額）" value={yenShort(d.won.amount)} sub={`${n(d.won.schools)}校 / ${n(d.won.seats)}人`} />
        <Kpi icon="trend" tone="sky" label="Binary Backlog（確度50%以上）" value={yenShort(d.binary.amount)} sub={`${n(d.binary.schools)}校 / ${n(d.binary.seats)}人`} />
        <Kpi icon="list" tone="sun" label="All Backlog（未受注すべて）" value={yenShort(d.all.amount)} sub={`${n(d.all.schools)}校 / ${n(d.all.seats)}人`} />
        <Kpi icon="people" tone="coral" label="現在の契約人数" value={`${n(d.current.seats)}人`} sub={`${n(d.current.schools)}校`} />
      </div>

      {/* 警告 */}
      <div className="flex flex-wrap gap-2.5">
        <AlertLink href={`/?fy=${fy}&alert=overdue#accounts`} count={overdueCount} label="期限切れのネクストアクション" />
        <AlertLink href={`/?fy=${fy}&alert=noaction#accounts`} count={noActionCount} label="ネクストアクション未設定" />
        <AlertLink href={`/?fy=${fy}&alert=focus#accounts`} count={focusExpiredCount} label="Focus期限切れ" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card title={<>Opportunity（受注前）のステージ別<Sub>{fyLabel(fy)}・学校数・人数・金額</Sub></>} className="rounded-[28px]">
            <StageRows rows={d.byStage.map((s) => ({ name: s.stage, ...s }))} />
            <p className="mt-3 text-xs text-muted">商談済み（累計）は受注・失注になった案件も含みます。検討中＝商談済み（累計）−（受注＋失注）。</p>
          </Card>
          <Card title={<>Engagement（受注後）のステータス別<Sub>全期間・学校数・人数・金額</Sub></>} className="rounded-[28px]">
            <StageRows rows={d.byStatus.map((s) => ({ name: s.status, ...s }))} />
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card title="今月の動き">
            <div className="grid grid-cols-3 gap-2 text-center">
              <MonthTile label="新規" value={d.newThisMonth.count} cls="bg-bg text-ink" />
              <MonthTile label="受注" value={d.wonThisMonth.count} cls="bg-mint-soft text-brand" />
              <MonthTile label="失注" value={d.lostThisMonth.count} cls="bg-coral-soft text-coral-ink" />
            </div>
          </Card>
          <Card title="アップセルフォーキャスト">
            <UpsellLine label="Binary Backlog" s={d.upsellBinary} />
            <UpsellLine label="All Backlog" s={d.upsellAll} />
          </Card>
          <Card title="もうすぐ更新（3か月以内）" tone="sun">
            {d.renewals.length === 0 ? (
              <Empty>該当なし</Empty>
            ) : (
              <ul className="flex flex-col gap-1.5 text-sm">
                {d.renewals.map((e) => {
                  const acc = rows.find((r) => r.id === e.accountId);
                  return (
                    <li key={e.id} className="flex justify-between gap-2">
                      <span className="truncate">{acc && <AccountLink id={acc.id} name={acc.name} />}</span>
                      <span className="whitespace-nowrap tabular-nums">{formatDate(e.endDate).slice(5)}・{yen(e.amount)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* アカウント一覧 */}
      <section id="accounts" className="scroll-mt-6 rounded-[28px] border-2 border-line bg-white px-7 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black">
            アカウント一覧<Sub>{list.length}校</Sub>
          </h2>
          {canEdit(me) && (
            <Link href="/accounts/new" className={`${primaryBtnCls} no-underline`}>
              ＋ アカウント追加
            </Link>
          )}
        </div>
        <form className="mt-4 flex flex-wrap items-center gap-2" action="/">
          <input type="hidden" name="fy" value={fy} />
          <label className="flex w-56 items-center gap-2 rounded-full border-2 border-line bg-bg px-4 py-1.5">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5B6F66" strokeWidth="2.4" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <input name="q" defaultValue={sp.q} aria-label="学校名・市区町村で検索" placeholder="学校名・市区町村で検索" className="w-full bg-transparent text-sm outline-none" />
          </label>
          <select name="owner" defaultValue={sp.owner ?? ""} className={filterCls}>
            <option value="">担当：すべて</option>
            {d.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <select name="stage" defaultValue={sp.stage ?? ""} className={filterCls}>
            <option value="">ステージ：すべて</option>
            {[...OPP_STAGES, ...ENG_STATUSES, "未着手"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select name="sort" defaultValue={sp.sort ?? ""} className={filterCls}>
            <option value="">並び順：学校名</option>
            <option value="due">並び順：期日</option>
            <option value="amount">並び順：契約金額</option>
            <option value="pipeline">並び順：案件金額</option>
            <option value="renew">並び順：更新が近い順</option>
          </select>
          <select name="has" defaultValue={sp.has ?? ""} className={filterCls}>
            <option value="">表示：すべての学校</option>
            <option value="eng">表示：契約中のみ</option>
            <option value="opp">表示：案件ありのみ</option>
            <option value="renew">表示：更新が近い（6か月以内）</option>
          </select>
          <label className={`${filterCls} flex cursor-pointer items-center gap-1.5`}>
            <input type="checkbox" name="focus" value="1" defaultChecked={!!sp.focus} className="accent-brand" />★ Focusのみ
          </label>
          <button className="rounded-full bg-brand px-4 py-2 text-[13px] font-bold text-white hover:bg-brand-dark">絞り込む</button>
          {filtered && <Link href={`/?fy=${fy}#accounts`} className="text-xs font-bold text-muted underline">解除</Link>}
        </form>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[1100px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="w-[22%] px-3 py-2 font-bold">学校</th>
                <th className="w-[24%] px-3 py-2 font-bold">契約中（Engagement）</th>
                <th className="w-[30%] px-3 py-2 font-bold">案件（Opportunity）</th>
                <th className="px-3 py-2 font-bold">ネクストアクション</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const td = "border-t-2 border-dashed border-dash px-3 py-3 align-top";
                return (
                  <tr key={r.id} className="hover:bg-bg/60">
                    {/* 学校 */}
                    <td className={td}>
                      <div className="flex items-start gap-1.5">
                        {r.focus && <span title={r.focusComment ?? "Focus"} className="text-lg leading-5 text-[#E2B53A]">★</span>}
                        <div className="min-w-0">
                          <AccountLink id={r.id} name={r.name} />
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                            <span>{r.prefecture}{r.city ? ` ${r.city}` : ""}</span>
                            <span>{userName(d.users, r.ownerId)}</span>
                          </div>
                          {r.focusExpired && <div className="mt-1"><Warn tone="amber">Focus期限切れ</Warn></div>}
                        </div>
                      </div>
                    </td>
                    {/* 契約中 */}
                    <td className={td}>
                      {r.activeEngs.length === 0 ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {r.activeEngs.slice(0, 2).map((e) => {
                            const left = daysBetween(today, e.endDate);
                            return (
                              <div key={e.id}>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <StageBadge stage={e.status} />
                                  <span className="font-black tabular-nums">{n(e.seats)}人 {yen(e.amount)}</span>
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted tabular-nums">
                                  {formatDate(e.startDate)}〜{formatDate(e.endDate)}
                                  {left <= RENEW_SOON_DAYS && <span className="rounded-full bg-[#FFF3CC] px-2 py-0.5 font-black text-sun-ink">更新まで{left}日</span>}
                                </div>
                              </div>
                            );
                          })}
                          {r.activeEngs.length > 2 && <span className="text-xs font-bold text-muted">ほか{r.activeEngs.length - 2}件</span>}
                        </div>
                      )}
                    </td>
                    {/* 案件 */}
                    <td className={td}>
                      {r.openOpps.length === 0 ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {r.openOpps.slice(0, 2).map((o) => (
                            <div key={o.id}>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <StageBadge stage={o.stage} />
                                <TypeTag type={o.type} />
                                <span className="font-black tabular-nums">{n(o.seats)}人 {yen(o.amount)}</span>
                                <span className="text-xs font-bold text-muted">{o.probability}%</span>
                              </div>
                              <div className="mt-0.5 text-xs text-muted tabular-nums">
                                {formatDate(o.expectedStartDate)}〜{formatDate(contractEndDate(o.expectedStartDate, o.months))}
                              </div>
                            </div>
                          ))}
                          {r.openOpps.length > 2 && <span className="text-xs font-bold text-muted">ほか{r.openOpps.length - 2}件</span>}
                        </div>
                      )}
                    </td>
                    {/* ネクストアクション */}
                    <td className={td}>
                      {r.nextAction ? (
                        (() => {
                          const diff = daysBetween(today, r.nextAction.dueDate);
                          const cls = diff < 0 ? "bg-coral-soft text-coral-ink" : diff <= 3 ? "bg-[#FFF3CC] text-sun-ink" : "bg-mint-soft text-brand";
                          return (
                            <>
                              <div className="font-bold">{r.nextAction.content}</div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                                <span className={`rounded-full px-2 py-0.5 font-black tabular-nums ${cls}`}>
                                  {formatDate(r.nextAction.dueDate).slice(5)}・{diff < 0 ? `${-diff}日超過` : diff === 0 ? "今日" : `あと${diff}日`}
                                </span>
                                <span className="font-bold text-ink-2">{userName(d.users, r.nextAction.ownerId)}</span>
                                {r.openActionCount > 1 && <span className="text-muted">（ほか{r.openActionCount - 1}件）</span>}
                              </div>
                            </>
                          );
                        })()
                      ) : r.needsAction ? (
                        <Warn>ネクストアクション未設定</Warn>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list.length === 0 && <Empty>該当するアカウントはありません</Empty>}
        </div>
      </section>
    </div>
  );
}

function Big({ label, value, unit, sub, tone = "" }: { label: string; value: string; unit: string; sub?: React.ReactNode; tone?: string }) {
  return (
    <div>
      <div className="text-[13px] font-bold text-muted">{label}</div>
      <div className={`text-[34px] font-black tabular-nums ${tone}`}>
        {value}
        <span className="text-lg">{unit}</span>
      </div>
      {sub && <div className="text-[13px] text-muted">{sub}</div>}
    </div>
  );
}

function AlertLink({ href, count, label }: { href: string; count: number; label: string }) {
  if (count === 0)
    return <span className="rounded-full border-2 border-line bg-white px-4 py-2 text-sm font-bold text-muted">{label} 0件</span>;
  return (
    <Link href={href} className="rounded-full border-2 border-coral bg-coral-soft px-4 py-2 text-sm font-black text-coral-ink no-underline hover:underline">
      {label} {count}件
    </Link>
  );
}

function MonthTile({ label, value, cls }: { label: string; value: number; cls: string }) {
  return (
    <div className={`rounded-2xl px-1 py-2.5 ${cls}`}>
      <div className="text-xs font-bold opacity-80">{label}</div>
      <div className="text-2xl font-black tabular-nums">{value}</div>
    </div>
  );
}

function UpsellLine({ label, s }: { label: string; s: Sum }) {
  return (
    <div className="flex justify-between gap-3 py-1 text-sm">
      <span className="text-muted">{label}</span>
      <Triple schools={s.schools} seats={s.seats} amount={s.amount} className="font-black" />
    </div>
  );
}

/** ステージ別の横棒（棒の長さは件数に比例） */
function StageRows({ rows }: { rows: ({ name: string } & Sum)[] }) {
  const max = Math.max(...rows.map((r) => r.count), 1);
  return (
    <div className="flex flex-col gap-3">
      {rows.map((r) => (
        <div key={r.name} className="grid grid-cols-[150px_minmax(0,1fr)_44px_80px_112px] items-center gap-3 text-sm tabular-nums" title={`${r.name}：${r.count}件`}>
          <span className="justify-self-start"><StageBadge stage={r.name} /></span>
          <div className="h-3.5 rounded-full bg-track">
            <div className={`h-full rounded-full ${palette(r.name).bar}`} style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
          <span className="text-right font-bold">{n(r.schools)}校</span>
          <span className="text-right font-bold">{n(r.seats)}人</span>
          <span className="text-right text-ink-2">{yen(r.amount)}</span>
        </div>
      ))}
    </div>
  );
}

/** 目標人数に対する積み上げバー：受注済み → Binary → その他のBacklog */
function TargetBar({ target, won, binary, all }: { target: number | null; won: number; binary: number; all: number }) {
  const rest = Math.max(all - binary, 0);
  const total = Math.max(target ?? 0, won + all, 1);
  const w = (v: number) => `${(v / total) * 100}%`;
  const segs = [
    { label: "受注済み", value: won, cls: "bg-brand" },
    { label: "Binary Backlog", value: binary, cls: "bg-mint-mid" },
    { label: "その他のBacklog", value: rest, cls: "bg-mint" },
  ].filter((s) => s.value > 0);
  return (
    <>
      <div className="relative mt-5 h-7 rounded-full bg-track">
        <div className="flex h-full gap-[3px] overflow-hidden rounded-full">
          {segs.map((s) => (
            <div key={s.label} title={`${s.label}：${n(s.value)}人`} className={`h-full ${s.cls}`} style={{ width: w(s.value) }} />
          ))}
        </div>
        {target != null && <div aria-hidden="true" className="absolute -bottom-1.5 -top-1.5 w-1 rounded bg-ink" style={{ left: `calc(${w(target)} - 2px)` }} title={`目標：${n(target)}人`} />}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] font-bold text-ink-2">
        <Legend cls="bg-brand" label={`受注済み ${n(won)}人`} />
        <Legend cls="bg-mint-mid" label={`Binary Backlog ${n(binary)}人`} />
        <Legend cls="bg-mint" label={`その他のBacklog ${n(rest)}人`} />
        {target != null && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3.5 w-1 rounded bg-ink" />目標 {n(target)}人
          </span>
        )}
      </div>
    </>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded ${cls}`} />
      {label}
    </span>
  );
}
