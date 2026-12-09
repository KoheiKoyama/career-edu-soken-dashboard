import type { ReactNode } from "react";
import Link from "next/link";

/** 白い角丸カード */
export function Card({
  title,
  children,
  actions,
  className = "",
  tone = "white",
}: {
  title?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  tone?: "white" | "sun";
}) {
  const t = tone === "sun" ? "border-sun bg-sun-soft" : "border-line bg-white";
  return (
    <section className={`rounded-3xl border-2 px-6 py-5 ${t} ${className}`}>
      {(title || actions) && (
        <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black">{title}</h2>
          <div className="flex items-center gap-2 has-[details[open]]:basis-full">{actions}</div>
        </header>
      )}
      {children}
    </section>
  );
}

/** 補足の小さい文字（見出しの横など） */
export function Sub({ children }: { children: ReactNode }) {
  return <span className="ml-1 text-[13px] font-bold text-muted">{children}</span>;
}

/** ステージ・ステータスの配色 */
export const stagePalette: Record<string, { pill: string; bar: string; panel: string }> = {
  リード: { pill: "bg-[#EEF2EF] text-[#3E5148]", bar: "bg-[#B9C7BF]", panel: "bg-[#F6F9F7] border-[#E1EAE5]" },
  商談予定済み: { pill: "bg-sky-soft text-sky-ink", bar: "bg-[#8CCBE6]", panel: "bg-[#F3FAFD] border-[#D3EAF4]" },
  商談済み: { pill: "bg-mint-soft text-brand", bar: "bg-mint-mid", panel: "bg-bg border-line" },
  "商談済み（累計）": { pill: "bg-mint-soft text-brand", bar: "bg-mint-mid", panel: "bg-bg border-line" },
  検討中: { pill: "bg-[#FFE9D6] text-[#8A4A12]", bar: "bg-[#F7B77E]", panel: "bg-[#FFF6EE] border-[#F6DCC4]" },
  受注: { pill: "bg-brand text-white", bar: "bg-brand", panel: "bg-mint-soft border-mint" },
  失注: { pill: "bg-coral-soft text-coral-ink", bar: "bg-coral", panel: "bg-[#FFF5F2] border-[#F6D3C9]" },
  保留: { pill: "bg-[#FFF3CC] text-sun-ink", bar: "bg-sun", panel: "bg-[#FFFBEC] border-[#F5E6AE]" },
  Onboarding: { pill: "bg-teal-soft text-teal-ink", bar: "bg-[#7CC7D3]", panel: "bg-[#F3FBFC] border-[#CDEBEF]" },
  "Customer Success": { pill: "bg-brand text-white", bar: "bg-brand", panel: "bg-mint-soft border-mint" },
  契約終了: { pill: "bg-[#E4E9E6] text-[#3E5148]", bar: "bg-[#B9C7BF]", panel: "bg-[#F6F9F7] border-[#E1EAE5]" },
  未着手: { pill: "bg-white text-muted ring-2 ring-line", bar: "bg-line", panel: "bg-white border-line" },
};
const fallback = stagePalette["リード"];
export const palette = (stage: string) => stagePalette[stage] ?? fallback;

export function StageBadge({ stage, size = "sm" }: { stage: string; size?: "sm" | "md" }) {
  const s = size === "md" ? "px-3.5 py-1 text-sm" : "px-3 py-1 text-xs";
  return <span className={`inline-block whitespace-nowrap rounded-full font-black ${s} ${palette(stage).pill}`}>{stage}</span>;
}

export const typePalette: Record<string, string> = {
  新規: "bg-sky-soft text-sky-ink",
  更新: "bg-[#FFF3CC] text-sun-ink",
  アップセル: "bg-coral-soft text-coral-ink",
};

export function TypeTag({ type }: { type: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${typePalette[type] ?? "bg-track text-ink-2"}`}>{type}</span>;
}

export function Warn({ children, tone = "red" }: { children: ReactNode; tone?: "red" | "amber" }) {
  const c = tone === "red" ? "bg-coral-soft text-coral-ink" : "bg-[#FFF3CC] text-sun-ink";
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-black ${c}`}>{children}</span>;
}

/** 傾いたステッカー風タグ */
export function Sticker({ children, tone = "coral", className = "" }: { children: ReactNode; tone?: "coral" | "sun"; className?: string }) {
  const c = tone === "coral" ? "bg-coral text-[#6A2414]" : "bg-sun text-[#5A4000]";
  return <div className={`inline-block rounded-full px-3.5 py-1.5 text-sm font-black ${c} ${className}`}>{children}</div>;
}

export function Avatar({ name, initial: init, size = "sm" }: { name: string; initial?: string; size?: "sm" | "md" }) {
  const s = size === "md" ? "h-9 w-9 text-sm" : "h-6 w-6 text-[11px]";
  const initial = init ?? (name && name !== "—" ? name.slice(-1) : "?");
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-mint font-black text-brand ${s}`}>
      {initial}
    </span>
  );
}

export function Person({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Avatar name={name} />
      {name}
    </span>
  );
}

export function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 text-xs font-bold text-muted ${wide ? "sm:col-span-2" : ""}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

/** 絞り込みフォーム用（幅は呼び出し側で指定） */
export const filterCls =
  "rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-[13px] font-bold text-ink-2 focus:border-brand focus:outline-none";

export const inputCls =
  "w-full rounded-xl border-2 border-line bg-white px-3 py-1.5 text-sm font-medium text-ink focus:border-brand focus:outline-none disabled:bg-track";

export function Select({ name, options, defaultValue, required, blank, className }: { name: string; options: readonly (string | { value: string; label: string })[]; defaultValue?: string | number | null; required?: boolean; blank?: string; className?: string }) {
  return (
    <select name={name} defaultValue={defaultValue == null ? "" : String(defaultValue)} required={required} className={className ?? inputCls}>
      {blank !== undefined && <option value="">{blank}</option>}
      {options.map((o) => {
        const v = typeof o === "string" ? o : o.value;
        const l = typeof o === "string" ? o : o.label;
        return (
          <option key={v} value={v}>
            {l}
          </option>
        );
      })}
    </select>
  );
}

export const primaryBtnCls =
  "inline-flex items-center justify-center gap-1 rounded-full bg-brand px-4 py-2 text-sm font-black text-white shadow-[0_4px_0_#0E4A37] hover:bg-brand-dark active:translate-y-0.5 active:shadow-[0_2px_0_#0E4A37] disabled:opacity-50";

export function Button({ children, variant = "primary", type = "submit" }: { children: ReactNode; variant?: "primary" | "ghost" | "danger"; type?: "submit" | "button" }) {
  const c = {
    primary: primaryBtnCls,
    ghost: "rounded-full border-2 border-line bg-white px-4 py-1.5 text-sm font-bold text-ink-2 hover:bg-bg disabled:opacity-50",
    danger: "rounded-full border-2 border-coral bg-white px-4 py-1.5 text-sm font-bold text-coral-ink hover:bg-coral-soft disabled:opacity-50",
  }[variant];
  return (
    <button type={type} className={c}>
      {children}
    </button>
  );
}

/** クリックで開くフォーム（新規作成・編集用） */
export function Disclosure({ label, children, id, open, variant = "dashed" }: { label: ReactNode; children: ReactNode; id?: string; open?: boolean; variant?: "dashed" | "text" }) {
  const s =
    variant === "dashed"
      ? "rounded-full border-2 border-dashed border-mint-border bg-white px-3.5 py-1.5 text-[13px] font-bold text-brand hover:bg-bg"
      : "rounded-full px-2 py-1 text-xs font-bold text-brand hover:bg-bg";
  return (
    <details id={id} open={open} className="group open:w-full">
      <summary className={`inline-flex cursor-pointer list-none items-center gap-1 ${s}`}>{label}</summary>
      <div className="mt-2 rounded-2xl border-2 border-line bg-bg p-4">{children}</div>
    </details>
  );
}

const icons = {
  check: "M5 12l5 5L20 7",
  trend: "M4 18l6-6 4 4 6-8",
  list: "M4 6h16M4 12h16M4 18h10",
  people: "M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
};

export function Kpi({ label, value, sub, icon, tone }: { label: string; value: ReactNode; sub?: ReactNode; icon: keyof typeof icons; tone: "mint" | "sky" | "sun" | "coral" }) {
  const t = {
    mint: ["bg-mint-soft", "#17694F"],
    sky: ["bg-sky-soft", "#1D5F78"],
    sun: ["bg-[#FFF3CC]", "#7A5600"],
    coral: ["bg-coral-soft", "#9E3A24"],
  }[tone];
  return (
    <div className="flex items-start gap-3.5 rounded-3xl border-2 border-line bg-white p-5">
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${t[0]}`}>
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={t[1]} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d={icons[icon]} />
        </svg>
      </div>
      <div className="min-w-0">
        <div className="text-[13px] font-bold text-muted">{label}</div>
        <div className="text-[28px] font-black tabular-nums">{value}</div>
        {sub && <div className="text-[13px] tabular-nums text-muted">{sub}</div>}
      </div>
    </div>
  );
}

/** 「n校 x人 y円」の横並び */
export function Triple({ schools, seats, amount, className = "" }: { schools?: number; seats: number; amount: number; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap gap-x-3 tabular-nums ${className}`}>
      {schools != null && <span>{schools.toLocaleString("ja-JP")}校</span>}
      <span>{seats.toLocaleString("ja-JP")}人</span>
      <span>¥{Math.round(amount).toLocaleString("ja-JP")}</span>
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-muted">{children}</p>;
}

export function AccountLink({ id, name }: { id: string; name: string }) {
  return (
    <Link href={`/accounts/${id}`} className="font-black text-brand no-underline hover:underline">
      {name}
    </Link>
  );
}

/** 完了チェック用の丸ボタン */
export const checkCircleCls =
  "h-[26px] w-[26px] shrink-0 rounded-full border-2 border-mint-border bg-white hover:border-brand hover:bg-mint-soft";
