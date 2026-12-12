import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MethodMark, methodLabel } from "@/app/_components/payment-method";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Pagination } from "@/app/_components/ui/pagination";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getDebtors, getRepayments, OLD_DAYS, repaidRecently, REPAY_PAGE } from "@/lib/credit-data";
import type { Money } from "@/lib/currency";
import { requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { Avatar } from "../customers/bits";
import { CreditView } from "./credit-view";

export const metadata: Metadata = { title: "အကြွေးစာရင်း — Orange POS" };

type SP = Record<string, string | string[] | undefined>;
const one = (sp: SP, k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? "";

export default function CreditPage({ searchParams }: PageProps<"/app/credit">) {
  return (
    <Suspense fallback={<CreditSkeleton />}>
      <Credit searchParams={searchParams} />
    </Suspense>
  );
}

async function Credit({ searchParams }: { searchParams: Promise<SP> }) {
  const { shop } = await requireShop({ perm: "credit" });
  const m = shopMoney(shop);
  const sp = await searchParams;
  const tab = one(sp, "tab") === "history" ? "history" : "owed";
  const page = Math.max(1, Math.min(1000, Number(one(sp, "page")) || 1));
  const [debtors, recent, history] = await Promise.all([getDebtors(shop.id), repaidRecently(shop.id), tab === "history" ? getRepayments(shop.id, page) : null]);

  const owed = debtors.reduce((t, d) => t + d.due, 0);
  const old = debtors.filter((d) => d.days >= OLD_DAYS);
  const oldAmount = old.reduce((t, d) => t + d.due, 0);

  return (
    <div id="credit-top" className="scroll-mt-24 space-y-4 sm:space-y-5">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">အကြွေးစာရင်း</h1>
        <p className="text-[13.5px] text-ink-dim">ဘယ်သူ ဘယ်လောက် ကျန်လဲ၊ ပြန်ဆပ်တာ မှတ်မယ်</p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile icon="money-bag" tint="bg-amber-50" label="ရရန် စုစုပေါင်း" value={m.fmt(owed)} unit={m.unit} />
        <Tile icon="people" tint="bg-sky-50" label="အကြွေးရှိသူ" value={String(debtors.length)} unit="ယောက်" />
        <Tile icon="alarm" tint="bg-red-50" label={`${OLD_DAYS} ရက် ကျော်`} value={m.fmt(oldAmount)} unit={m.unit} sub={old.length ? `${old.length} ယောက်` : undefined} />
        <Tile icon="check" tint="bg-emerald-50" label="30 ရက်အတွင်း ပြန်ရ" value={m.fmt(recent.amount)} unit={m.unit} sub={recent.count ? `${recent.count} ကြိမ်` : undefined} />
      </div>

      <nav aria-label="အကြွေးစာရင်း" className="inline-grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07]">
        {(
          [
            ["owed", "ကြွေးကျန်", "/app/credit"],
            ["history", "ပြန်ဆပ် မှတ်တမ်း", "/app/credit?tab=history"],
          ] as const
        ).map(([id, label, href]) => (
          <Link
            key={id}
            href={href}
            aria-current={tab === id ? "page" : undefined}
            className={`grid h-11 place-items-center whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold transition-colors ${tab === id ? "bg-[#141012] text-white" : "text-ink-dim hover:text-brand-950"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "owed" ? <CreditView debtors={debtors} openFor={one(sp, "pay") || null} bill={one(sp, "bill") || null} /> : <History data={history!} page={page} m={m} />}
    </div>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function History({ data, page, m }: { data: Awaited<ReturnType<typeof getRepayments>>; page: number; m: Money }) {
  if (!data.rows.length)
    return (
      <div className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
        <Icon3D name="memo" size={56} />
        <h2 className="mt-3 text-[18px]">ပြန်ဆပ်တာ မရှိသေးပါ</h2>
        <p className="mt-1 max-w-sm text-[14px] leading-[1.6] text-ink-dim">&ldquo;ငွေဆပ်&rdquo; နဲ့ မှတ်တိုင်း ဒီမှာ ပေါ်ပါမယ်။</p>
      </div>
    );
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-black/[.05] rounded-3xl bg-white ring-1 ring-black/[.06]">
        {data.rows.map((r) => (
          <li key={r.id ?? r.at} className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <Avatar name={r.name ?? "?"} size={42} />
            <div className="min-w-0 flex-1">
              {r.customerId ? (
                <Link href={`/app/customers/${r.customerId}`} className="block truncate text-[14.5px] font-semibold leading-[1.5] hover:text-brand-700 hover:underline">
                  {r.name}
                </Link>
              ) : (
                <p className="truncate text-[14.5px] font-semibold leading-[1.5] text-ink-dim">ဖျက်ထားတဲ့ ဖောက်သည်</p>
              )}
              <p className="num truncate text-[12px] leading-[1.5] text-ink-dim">
                {when(r.at)} · ပြေစာ {r.bills} စောင်
              </p>
            </div>
            <span className="hidden items-center gap-2 text-[13px] font-semibold text-ink-dim sm:flex">
              <MethodMark id={r.method} size={24} />
              {methodLabel(r.method)}
            </span>
            <p className="num shrink-0 text-[15.5px] font-bold text-emerald-700">+{m.fmt(r.amount)}</p>
            {r.id ? (
              <a
                href={`/app/print/repay/${r.id}`}
                target="_blank"
                rel="noopener"
                aria-label={`${r.name ?? "ဖောက်သည်"} ${when(r.at)} ငွေဆပ် ပြေစာ print`}
                title="ပြေစာ Print"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-dim ring-1 ring-black/10 hover:bg-[#f6f4f5]"
              >
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z" />
                </svg>
              </a>
            ) : null}
          </li>
        ))}
      </ul>
      <Pagination page={page} pages={data.pages} total={data.total} size={REPAY_PAGE} href={(n) => `/app/credit?tab=history${n > 1 ? `&page=${n}` : ""}`} noun="ကြိမ်" />
    </div>
  );
}

function Tile({ icon, tint, label, value, unit, sub }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; sub?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06]">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
        <Icon3D name={icon} size={32} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] leading-[1.5] text-ink-dim">{label}</p>
        <p className="num truncate text-[19px] font-bold leading-tight sm:text-[21px]">
          {value} <span className="text-[12px] font-semibold text-ink-dim">{unit}</span>
        </p>
        {sub ? <p className="num truncate text-[12px] text-ink-dim">{sub}</p> : null}
      </div>
    </div>
  );
}

function CreditSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="space-y-1.5">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[84px] rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-[52px] w-72 rounded-2xl" />
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="space-y-2.5 md:hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[120px] w-full rounded-2xl" />
        ))}
      </div>
      <div className="hidden space-y-px overflow-hidden rounded-3xl md:block">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[68px] w-full rounded-none" />
        ))}
      </div>
    </div>
  );
}
