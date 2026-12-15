import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, activities, contacts, engagements, nextActions, opportunities, stageHistory } from "@/db/schema";
import * as A from "@/app/actions";
import { ActionForm, CancelButton } from "@/components/ActionForm";
import { AccountFields, ActivityFields, ContactFields, EngagementFields, NextActionFields, OpportunityFields, type RelatedOption } from "@/components/forms";
import { Avatar, Button, Card, Disclosure, Empty, Field, StageBadge, Sticker, Sub, TypeTag, Warn, checkCircleCls, inputCls } from "@/components/ui";
import { daysBetween, formatDate, formatDateTime, fyLabel, todayJST } from "@/lib/dates";
import { yen } from "@/lib/format";
import { currentStageOf, isOpenOpp, listUsers, userName } from "@/lib/queries";
import { canEdit, requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const n = (v: number) => v.toLocaleString("ja-JP");

/** アクティビティ種別ごとのアイコン（1文字）と色 */
function activityIcon(type: string): { ch: string; cls: string } {
  if (type.startsWith("訪問")) return { ch: "訪", cls: "bg-mint-soft text-brand" };
  if (type.startsWith("オンライン")) return { ch: "画", cls: "bg-mint-soft text-brand" };
  if (type.startsWith("電話")) return { ch: "電", cls: "bg-[#FFF3CC] text-sun-ink" };
  if (type.startsWith("メール")) return { ch: "✉", cls: "bg-sky-soft text-sky-ink" };
  if (type.startsWith("打ち合わせ")) return { ch: "打", cls: "bg-teal-soft text-teal-ink" };
  if (type.startsWith("イベント") || type.startsWith("ワークショップ")) return { ch: "会", cls: "bg-coral-soft text-coral-ink" };
  return { ch: "・", cls: "bg-track text-ink-2" };
}

export default async function AccountPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string; stage?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const me = await requireUser();
  const editable = canEdit(me);
  const today = todayJST();

  const [account] = await db.select().from(accounts).where(eq(accounts.id, id));
  if (!account) notFound();

  const [users, cts, opps, engs, acts, nas, hist] = await Promise.all([
    listUsers(),
    db.select().from(contacts).where(eq(contacts.accountId, id)).orderBy(desc(contacts.isPrimary), asc(contacts.createdAt)),
    db.select().from(opportunities).where(eq(opportunities.accountId, id)).orderBy(desc(opportunities.expectedStartDate)),
    db.select().from(engagements).where(eq(engagements.accountId, id)).orderBy(desc(engagements.startDate)),
    db.select().from(activities).where(eq(activities.accountId, id)).orderBy(desc(activities.date), desc(activities.createdAt)),
    db.select().from(nextActions).where(eq(nextActions.accountId, id)).orderBy(asc(nextActions.dueDate)),
    db.select().from(stageHistory).where(eq(stageHistory.accountId, id)).orderBy(desc(stageHistory.changedAt)).limit(50),
  ]);

  const openNas = nas.filter((x) => !x.done);
  const doneNas = nas.filter((x) => x.done).reverse();
  const related: RelatedOption[] = [
    ...opps.map((o) => ({ value: `opp:${o.id}`, label: `Opp：${o.name}` })),
    ...engs.map((e) => ({ value: `eng:${e.id}`, label: `契約：${e.startDate}〜${e.endDate}` })),
  ];
  const relatedLabel = (oppId: string | null, engId: string | null) => {
    if (oppId) return opps.find((o) => o.id === oppId)?.name;
    if (engId) {
      const e = engs.find((x) => x.id === engId);
      return e ? `契約 ${formatDate(e.startDate)}〜` : undefined;
    }
  };
  const contactName = (cid: string) => cts.find((c) => c.id === cid)?.name ?? "";
  const stage = currentStageOf(opps, engs);
  const openOpps = opps.filter(isOpenOpp);
  const inProgress = openOpps.length > 0 || engs.some((e) => e.status === "Onboarding");
  const focusExpired = account.focus && !!account.focusDue && account.focusDue < today;

  // ヘッダーの3つの数字
  const activeEngs = engs.filter((e) => e.startDate <= today && today <= e.endDate && e.status !== "契約終了");
  const contracted = { seats: activeEngs.reduce((s, e) => s + e.seats, 0), amount: activeEngs.reduce((s, e) => s + e.amount, 0) };
  const pipeline = { seats: openOpps.reduce((s, o) => s + o.seats, 0), amount: openOpps.reduce((s, o) => s + o.amount, 0) };
  const nearestEnd = activeEngs.map((e) => e.endDate).sort()[0];

  return (
    <div className="flex flex-col gap-5">
      <Link href="/#accounts" className="text-sm font-bold text-brand no-underline hover:underline">← アカウント一覧にもどる</Link>

      {/* ヘッダー */}
      <section className="relative rounded-[28px] border-2 border-line bg-white px-7 py-6 shadow-[0_6px_0_#D5EBDF]">
        {account.focus && <Sticker tone="sun" className="absolute -top-4 right-7 rotate-[3deg]">★ Focus中</Sticker>}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[34px] font-black text-brand">{account.name}</h1>
          <StageBadge stage={stage} size="md" />
          {inProgress && openNas.length === 0 && <Warn>ネクストアクション未設定</Warn>}
          {focusExpired && <Warn tone="amber">Focus期限切れ</Warn>}
        </div>
        <div className="mt-2 flex flex-wrap gap-2 text-[13px] font-bold text-ink-2">
          <Chip>{account.prefecture}{account.city ? ` ${account.city}` : ""}</Chip>
          <Chip>{account.establishment}・{account.schoolType}{account.courseType ? `（${account.courseType}）` : ""}</Chip>
          {account.studentCount != null && <Chip>在籍生徒数 {n(account.studentCount)}人</Chip>}
          <Chip>担当 {userName(users, account.ownerId)}</Chip>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <HeadStat label="契約中" cls="bg-mint-soft" labelCls="text-brand" value={contracted.seats ? `${n(contracted.seats)}人　${yen(contracted.amount)}` : "—"} />
          <HeadStat label="進行中の案件" cls="bg-sky-soft" labelCls="text-sky-ink" value={pipeline.seats ? `${n(pipeline.seats)}人　${yen(pipeline.amount)}` : "—"} />
          <HeadStat label="契約終了まで" cls="bg-sun-soft" labelCls="text-sun-ink" value={nearestEnd ? `あと${daysBetween(today, nearestEnd)}日（${formatDate(nearestEnd).slice(5)}）` : "—"} />
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          {/* ネクストアクション */}
          <Card
            title={<>ネクストアクション<Sub>未完了 {openNas.length}件</Sub></>}
            actions={
              editable && (
                <Disclosure label="＋ 追加" open={inProgress && openNas.length === 0}>
                  <ActionForm action={A.createNextAction.bind(null, id)} resetOnSuccess>
                    <NextActionFields users={users} me={me} related={related} />
                  </ActionForm>
                </Disclosure>
              )
            }
          >
            {openNas.length === 0 ? <Empty>未完了のネクストアクションはありません</Empty> : (
              <ul>
                {openNas.map((x) => {
                  const diff = daysBetween(today, x.dueDate);
                  const late = diff < 0;
                  return (
                    <li key={x.id} className="border-t-2 border-dashed border-dash py-3">
                      <div className="flex items-center gap-3.5">
                        {editable && (
                          <ActionForm action={A.completeNextAction.bind(null, x.id, id)}>
                            <button aria-label="完了にする" title="完了にする（アクティビティに記録されます）" className={checkCircleCls} />
                          </ActionForm>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[15px] font-bold">{x.content}</div>
                          <div className="text-xs text-muted">
                            {userName(users, x.ownerId)}
                            {relatedLabel(x.opportunityId, x.engagementId) && `・${relatedLabel(x.opportunityId, x.engagementId)}`}
                            {x.source !== "手入力" && "・自動作成"}
                          </div>
                        </div>
                        <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-black ${late ? "bg-coral-soft text-coral-ink" : "bg-mint-soft text-brand"}`}>
                          {formatDate(x.dueDate).slice(5)}・{late ? `${-diff}日超過` : diff === 0 ? "今日" : `あと${diff}日`}
                        </span>
                      </div>
                      {editable && (
                        <div className="mt-1 pl-10">
                          <Disclosure label="編集" variant="text">
                            <ActionForm action={A.updateNextAction.bind(null, x.id, id)}>
                              <NextActionFields n={x} users={users} me={me} related={related} />
                            </ActionForm>
                            <ActionForm action={A.deleteNextAction.bind(null, x.id, id)} confirm="このネクストアクションを削除しますか？" className="mt-2">
                              <Button variant="danger">削除</Button>
                            </ActionForm>
                          </Disclosure>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {doneNas.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-bold text-muted">完了済み（{doneNas.length}件）</summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {doneNas.map((x) => (
                    <li key={x.id} className="flex items-center justify-between text-sm text-muted">
                      <span className="line-through">{x.content}</span>
                      <span className="flex items-center gap-2 text-xs">
                        完了 {formatDate(x.doneDate)}
                        {editable && (
                          <ActionForm action={A.reopenNextAction.bind(null, x.id, id)}>
                            <button className="font-bold text-brand underline">未完了に戻す</button>
                          </ActionForm>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Card>

          {/* Opportunity */}
          <Card
            title="Opportunity（受注前の案件）"
            actions={
              editable && (
                <Disclosure label="＋ 追加">
                  <ActionForm action={A.createOpportunity.bind(null, id)} resetOnSuccess>
                    <OpportunityFields users={users} me={me} engagements={engs} />
                  </ActionForm>
                </Disclosure>
              )
            }
          >
            {opps.length === 0 ? <Empty>案件はまだありません</Empty> : (
              <div className="flex flex-col gap-2.5">
                {opps.map((o) => (
                  <article key={o.id} id={`opp-${o.id}`} className={`rounded-[18px] border-2 border-dash px-4 py-3.5 ${o.stage === "受注" ? "bg-[#F4FBF7]" : "bg-white"}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <StageBadge stage={o.stage} />
                      <span className="text-[15px] font-black">{o.name}</span>
                      <TypeTag type={o.type} />
                      <span className="ml-auto text-base font-black tabular-nums">{n(o.seats)}人　{yen(o.amount)}</span>
                    </div>
                    <div className="mt-1.5 text-xs text-muted tabular-nums">
                      {o.stage !== "受注" && o.stage !== "失注" && `確度 ${o.probability}%・`}
                      {o.amountOverride != null
                        ? `案件金額を個別設定（計算上は ${yen(o.seats * o.unitPrice * o.months)}）・`
                        : `${yen(o.unitPrice)} × ${o.months}か月・`}
                      {o.wonDate ? `受注日 ${formatDate(o.wonDate)}・契約開始 ` : `受注予定 ${formatDate(o.expectedCloseDate)}・契約開始予定 `}
                      {formatDate(o.expectedStartDate)}（{fyLabel(o.fiscalYear)}）・担当 {userName(users, o.ownerId)}
                    </div>
                    {o.lostReason && <p className="mt-1 text-xs text-ink-2">理由：{o.lostReason}</p>}
                    {o.memo && <p className="mt-1 whitespace-pre-wrap text-xs text-ink-2">{o.memo}</p>}
                    {editable && (
                      <div className="mt-1">
                        <Disclosure label="編集" variant="text" open={sp.edit === o.id}>
                          {sp.edit === o.id && sp.stage && <p className="mb-2 text-sm font-bold text-sun-ink">「{sp.stage}」にするには理由を入力して保存してください。</p>}
                          <ActionForm action={A.updateOpportunity.bind(null, o.id, id)}>
                            <OpportunityFields o={o} users={users} me={me} engagements={engs} stageOverride={sp.edit === o.id ? sp.stage : undefined} />
                          </ActionForm>
                          {!engs.some((e) => e.opportunityId === o.id) && (
                            <ActionForm action={A.deleteOpportunity.bind(null, o.id, id)} confirm="この案件を削除しますか？" className="mt-2">
                              <Button variant="danger">削除</Button>
                            </ActionForm>
                          )}
                        </Disclosure>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </Card>

          {/* Engagement */}
          <Card title="Engagement（受注後の契約）">
            {engs.length === 0 ? <Empty>契約はまだありません。Opportunity を受注にすると自動で作られます。</Empty> : (
              <div className="flex flex-col gap-2.5">
                {engs.map((e) => (
                  <article key={e.id} className="rounded-[18px] border-2 border-[#CDEBEF] bg-[#F3FBFC] px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StageBadge stage={e.status} />
                      <span className="text-[15px] font-black tabular-nums">{formatDate(e.startDate)} 〜 {formatDate(e.endDate)}</span>
                      {e.renewalCreated && <span className="rounded-full bg-sky-soft px-2 py-0.5 text-[11px] font-bold text-sky-ink">更新案件作成済み</span>}
                      <span className="ml-auto text-base font-black tabular-nums">{n(e.seats)}人　{yen(e.amount)}</span>
                    </div>
                    <div className="mt-1.5 text-xs text-muted tabular-nums">
                      実利用 {e.activeUsers != null ? `${n(e.activeUsers)}人` : "—"}・{e.amountOverride != null ? `契約金額を個別設定（計算上は ${yen(e.seats * e.unitPrice * e.months)}）` : `単価 ${yen(e.unitPrice)} × ${e.months}か月`}・{fyLabel(e.fiscalYear)}・担当 {userName(users, e.ownerId)}
                    </div>
                    {e.churnReason && <p className="mt-1 text-xs text-ink-2">解約理由：{e.churnReason}</p>}
                    {e.memo && <p className="mt-1 whitespace-pre-wrap text-xs text-ink-2">{e.memo}</p>}
                    {editable && (
                      <div className="mt-1">
                        <Disclosure label="編集" variant="text">
                          <ActionForm action={A.updateEngagement.bind(null, e.id, id)}>
                            <EngagementFields e={e} users={users} />
                          </ActionForm>
                        </Disclosure>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </Card>

          {/* アクティビティ */}
          <Card
            title={<>アクティビティ<Sub>{acts.length}件</Sub></>}
            actions={
              editable && (
                <Disclosure label="＋ 記録する">
                  <ActionForm action={A.createActivity.bind(null, id)} resetOnSuccess>
                    <ActivityFields users={users} me={me} contacts={cts} related={related} />
                  </ActionForm>
                </Disclosure>
              )
            }
          >
            {acts.length === 0 ? <Empty>記録はまだありません</Empty> : (
              <ol className="flex flex-col gap-3.5">
                {acts.map((a) => {
                  const ic = activityIcon(a.type);
                  return (
                    <li key={a.id} className="flex gap-3">
                      <div aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-black ${ic.cls}`}>{ic.ch}</div>
                      <div className="min-w-0 flex-1 rounded-2xl bg-[#F7FBF9] px-3.5 py-2.5">
                        <div className="flex flex-wrap gap-x-2 text-xs text-muted">
                          <span className="font-black text-ink tabular-nums">{formatDate(a.date)}</span>
                          <span>{a.type}</span>
                          <span>{userName(users, a.performedBy)}</span>
                          {a.contactIds.length > 0 && <span>相手：{a.contactIds.map(contactName).filter(Boolean).join("、")}</span>}
                          {relatedLabel(a.opportunityId, a.engagementId) && <span>・{relatedLabel(a.opportunityId, a.engagementId)}</span>}
                        </div>
                        <div className="mt-0.5 text-sm font-bold">{a.title}</div>
                        {a.body && <p className="mt-0.5 whitespace-pre-wrap text-[13px] text-ink-2">{a.body}</p>}
                        {editable && (
                          <ActionForm action={A.deleteActivity.bind(null, a.id, id)} confirm="このアクティビティを削除しますか？">
                            <button className="mt-1 text-xs text-muted hover:text-alert">削除</button>
                          </ActionForm>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          {/* Focus */}
          <Card title="★ Focus" tone={account.focus ? "sun" : "white"}>
            {account.focus ? (
              <>
                <p className="whitespace-pre-wrap text-sm font-bold">{account.focusComment || "（コメントなし）"}</p>
                <p className="mt-2 text-xs text-[#6B5A1E]">
                  {userName(users, account.focusSetBy)}が{formatDate(account.focusSetOn).slice(5)}に設定・期限 {account.focusDue ? formatDate(account.focusDue).slice(5) : "なし"}
                </p>
              </>
            ) : <Empty>Focus は設定されていません</Empty>}
            {editable && (
              <div className="mt-2">
                <Disclosure label="Focus を編集" variant="text">
                  <ActionForm action={A.updateFocus.bind(null, id)}>
                    <div className="flex flex-col gap-2">
                      <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" name="focus" defaultChecked={account.focus} className="accent-brand" /> Focus にする</label>
                      <Field label="Focusコメント"><textarea name="focusComment" rows={2} defaultValue={account.focusComment ?? ""} className={inputCls} /></Field>
                      <Field label="Focus期限"><input type="date" name="focusDue" defaultValue={account.focusDue ?? ""} className={inputCls} /></Field>
                      <div className="flex flex-wrap items-center gap-2"><Button>保存</Button><CancelButton /></div>
                    </div>
                  </ActionForm>
                </Disclosure>
              </div>
            )}
          </Card>

          {/* コンタクト */}
          <Card
            title="コンタクト"
            actions={
              editable && (
                <Disclosure label="＋ 追加">
                  <ActionForm action={A.createContact.bind(null, id)} resetOnSuccess>
                    <ContactFields />
                  </ActionForm>
                </Disclosure>
              )
            }
          >
            {cts.length === 0 ? <Empty>登録はまだありません</Empty> : (
              <ul>
                {cts.map((c) => (
                  <li key={c.id} className={`border-t-2 border-dashed border-dash py-2.5 ${c.status !== "在籍" ? "opacity-60" : ""}`}>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={c.name} initial={c.name.slice(0, 1)} size="md" />
                      <div className="min-w-0">
                        <div className="text-sm font-black">
                          {c.name}
                          {c.isPrimary && <span className="ml-1.5 text-[11px] text-brand">主担当</span>}
                          {c.status !== "在籍" && <span className="ml-1.5 text-[11px] text-muted">{c.status}</span>}
                        </div>
                        <div className="text-xs text-muted">{c.roleType}{c.roleDetail ? `・${c.roleDetail}` : ""}</div>
                        {(c.email || c.phone) && <div className="text-xs text-muted">{[c.email, c.phone].filter(Boolean).join("・")}</div>}
                      </div>
                    </div>
                    {c.memo && <p className="mt-1 whitespace-pre-wrap text-xs text-ink-2">{c.memo}</p>}
                    {editable && (
                      <Disclosure label="編集" variant="text">
                        <ActionForm action={A.updateContact.bind(null, c.id, id)}>
                          <ContactFields c={c} />
                        </ActionForm>
                        <ActionForm action={A.deleteContact.bind(null, c.id, id)} confirm="このコンタクトを削除しますか？" className="mt-2">
                          <Button variant="danger">削除</Button>
                        </ActionForm>
                      </Disclosure>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* 基本情報 */}
          <Card title="基本情報">
            <dl className="grid grid-cols-[76px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-[13px]">
              <dt className="text-muted">住所</dt><dd>{account.address || "—"}</dd>
              <dt className="text-muted">代表電話</dt><dd>{account.phone || "—"}</dd>
              <dt className="text-muted">Web</dt><dd className="truncate">{account.website ? <a href={account.website} target="_blank" rel="noreferrer" className="font-bold text-brand underline">{account.website}</a> : "—"}</dd>
              <dt className="text-muted">メモ</dt><dd className="whitespace-pre-wrap">{account.memo || "—"}</dd>
            </dl>
            {editable && (
              <div className="mt-2 flex flex-col gap-1">
                <Disclosure label="基本情報を編集" variant="text">
                  <ActionForm action={A.updateAccount.bind(null, id)}>
                    <AccountFields a={account} users={users} me={me} />
                  </ActionForm>
                </Disclosure>
                <Disclosure label={<span className="text-alert">アカウントを削除</span>} variant="text">
                  <ActionForm action={A.deleteAccount.bind(null, id)} confirm="本当に削除しますか？元に戻せません。">
                    <p className="mb-2 text-xs text-ink-2">配下のコンタクト・案件・契約・アクティビティ・ネクストアクション・履歴もすべて削除されます。</p>
                    <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" name="confirm" /> 削除することを確認しました</label>
                    <Button variant="danger">削除</Button>
                  </ActionForm>
                </Disclosure>
              </div>
            )}
          </Card>

          {/* 変更履歴 */}
          <Card title="ステージ変更履歴">
            {hist.length === 0 ? <Empty>履歴はまだありません</Empty> : (
              <ul>
                {hist.map((h) => {
                  const target = h.targetType === "Opportunity" ? opps.find((o) => o.id === h.targetId)?.name : "契約";
                  const fmt = (v: string | null) => (v && h.field === "金額" ? yen(Number(v)) : v ?? "—");
                  return (
                    <li key={h.id} className="border-t-2 border-dashed border-dash py-2">
                      <div className="text-xs text-muted tabular-nums">{formatDateTime(h.changedAt)}・{h.changedBy ? userName(users, h.changedBy) : "自動"}</div>
                      <div className="text-[13px] font-bold">
                        {target}{h.field !== "ステージ" && h.field !== "ステータス" ? `の${h.field}` : ""}：{h.before == null ? "作成" : fmt(h.before)} → {fmt(h.after)}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-bg px-3 py-1">{children}</span>;
}

function HeadStat({ label, value, cls, labelCls }: { label: string; value: string; cls: string; labelCls: string }) {
  return (
    <div className={`rounded-[18px] px-4 py-3 ${cls}`}>
      <div className={`text-xs font-bold ${labelCls}`}>{label}</div>
      <div className="text-xl font-black tabular-nums">{value}</div>
    </div>
  );
}
