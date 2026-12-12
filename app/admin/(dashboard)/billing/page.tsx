import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MethodMark } from "@/app/_components/payment-method";
import { Card } from "@/app/_components/ui/card";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Skeleton, SkeletonCard, SkeletonRow } from "@/app/_components/ui/skeleton";
import { getBilling, type DueShop } from "@/lib/billing";
import type { PaymentMethod } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";
import { statusLabel } from "@/lib/shop-labels";
import { getPackagePrices } from "@/lib/package-price";
import { PACKAGE_NAME, PERIODS, perMonth, periodLabel, STAFF_LIMITS, type PackagePrices } from "@/lib/pricing";
import { IssueInvoiceButton, PackagePriceButton, RecordPaymentButton, ShopFinder } from "./billing-client";
import { NewShopButton } from "../shops/new-shop";
import { listInvoices } from "@/lib/invoices";
import { invoiceNo, invoiceStatusLabel } from "@/lib/invoice-format";
import type { InvoiceStatus } from "@/lib/db/schema";

export const metadata: Metadata = { title: "ငွေကောက်ခံ — Admin" };

const fmt = (n: number) => new Intl.NumberFormat("en-US").format(n);
const fmtDay = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

/* Who has to pay, what came in this month, and the latest payments.
   Payments are recorded by hand ("ငွေရပြီ") after checking the transfer. */
export default function BillingPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.5rem,2.6vw,2rem)]">ငွေကောက်ခံ</h1>
          <p className="mt-1 text-[14.5px] text-ink-dim">ဘယ်ဆိုင် ပေးရမလဲ၊ ဘယ်ဆိုင် ပေးပြီးပြီလဲ</p>
        </div>
        <Suspense fallback={<NewShopButton />}>
          <NewShop />
        </Suspense>
      </div>
      <Suspense fallback={<BillingSkeleton />}>
        <Body />
      </Suspense>
    </div>
  );
}

async function NewShop() {
  return <NewShopButton prices={await getPackagePrices()} />;
}

async function Body() {
  const { role } = await requireAdmin({ allow: "billing" });
  // Billing staff can't open shop pages, so names stay plain text for them.
  const full = role === "admin";
  const [b, prices, invoices] = await Promise.all([getBilling(), getPackagePrices(), listInvoices(20)]);
  const tiles: [Icon3DName, string, string, string][] = [
    ["money-bag", "ဒီလ ရငွေ", `${fmt(b.month.total)} ကျပ်`, `${b.month.shops} ဆိုင် ပေးပြီး`],
    ["alarm", "ရက်ကျော်နေ", `${b.counts.overdue} ဆိုင်`, "ငွေ မရသေး"],
    ["hourglass", "၇ ရက်အတွင်း ကုန်မယ်", `${b.counts.soon} ဆိုင်`, b.counts.none ? `မှတ်တမ်းမရှိ ${b.counts.none} ဆိုင်` : `ဖွင့်ထား ${b.active} ဆိုင်`],
  ];

  return (
    <div className="mt-6 space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(([icon, k, v, sub]) => (
          <div key={k} className="flex items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06]">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-pink-50">
              <Icon3D name={icon} size={32} />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] text-ink-dim">{k}</p>
              <p className="num text-[20px] font-bold leading-tight">{v}</p>
              <p className="text-[12.5px] text-ink-dim">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      <Card title="ဆိုင် ရှာမယ်" icon="store" hint="ငွေရပြီ / Invoice">
        <ShopFinder
          shops={b.all.map((s) => ({ id: s.id, name: s.name, statusLabel: statusLabel[s.status], ownerEmail: s.ownerEmail, prices, paidUntil: s.paidUntil, branch: s.branch }))}
          detailLinks={full}
        />
      </Card>

      <Card title="Package ဈေး" icon="memo" hint={PACKAGE_NAME} action={full ? <PackagePriceButton prices={prices} /> : undefined}>
        <ul className="grid grid-cols-3 gap-2 sm:gap-3">
          {PERIODS.map((p) => (
            <li key={p} className="rounded-2xl bg-[#f7f4f5] px-3 py-3 sm:px-4">
              <p className="text-[13px] font-semibold text-ink-dim">{periodLabel(p)}</p>
              <p className="num mt-0.5 text-[17px] font-bold leading-tight sm:text-[20px]">{fmt(prices[p])}</p>
              <p className="num text-[12px] text-ink-dim">တစ်လ {fmt(perMonth(prices[p], p))}</p>
            </li>
          ))}
        </ul>
        <p className="num mt-3 text-[13px] text-ink-dim">
          ပါတဲ့ account (တစ်ဆိုင်): Owner 1 · Manager {STAFF_LIMITS.manager} · Cashier {STAFF_LIMITS.cashier}
        </p>
      </Card>

      <Card title="ပေးရမယ့် ဆိုင်" icon="credit-card" hint={b.due.length ? `${b.due.length} ဆိုင်` : undefined}>
        {b.due.length === 0 ? (
          <div className="py-8 text-center">
            <Icon3D name="check" size={56} className="mx-auto" />
            <p className="mt-2 text-[15px] font-semibold">ပေးရမယ့် ဆိုင် မရှိပါ</p>
          </div>
        ) : (
          <ul className="-mx-1 divide-y divide-black/[.05]">
            {b.due.map((d) => (
              <DueRow key={d.id} d={d} prices={prices} full={full} />
            ))}
          </ul>
        )}
      </Card>

      <Card title="Invoice များ" icon="memo" hint="နောက်ဆုံး ၂၀">
        {invoices.length === 0 ? (
          <p className="py-6 text-center text-[14px] leading-relaxed text-ink-dim">Invoice မထုတ်ရသေးပါ။ ဆိုင်ဖွင့်ပြီးတာနဲ့ ဒါမှမဟုတ် “Invoice ထုတ်မယ်” ကနေ ထုတ်လို့ရတယ်။</p>
        ) : (
          <ul className="-mx-1 divide-y divide-black/[.05]">
            {invoices.map((v) => (
              <li key={v.id}>
                <Link href={`/admin/invoices/${v.id}`} className="flex min-h-[60px] items-center gap-3 rounded-xl px-1 py-3 hover:bg-[#fbf9fa]">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-semibold">
                      <span className="num">{invoiceNo(v.number)}</span> · {v.shopName}
                    </p>
                    <p className="num text-[12.5px] text-ink-dim">
                      {v.months} လ · {fmtDay(v.createdAt)} · {v.createdByName}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="num text-[15px] font-bold">{fmt(v.amount)}</p>
                    <InvoiceBadge status={v.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="ငွေရတဲ့ မှတ်တမ်း" icon="receipt" hint="နောက်ဆုံး ၃၀">
        {b.recent.length === 0 ? (
          <p className="py-6 text-center text-[14px] text-ink-dim">မှတ်တမ်း မရှိသေးပါ။ ဆိုင်တစ်ဆိုင်မှာ “ငွေရပြီ” နှိပ်ရင် ဒီမှာ ပေါ်မယ်။</p>
        ) : (
          <ul className="-mx-1 divide-y divide-black/[.05]">
            {b.recent.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-1 py-3">
                <MethodMark id={p.method as PaymentMethod} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-semibold">
                    {p.shopId && full ? (
                      <Link href={`/admin/shops/${p.shopId}`} className="hover:text-pink-700 hover:underline">
                        {p.shopName}
                      </Link>
                    ) : (
                      <span>
                        {p.shopName}
                        {p.shopId ? "" : " (ဖျက်ပြီး)"}
                      </span>
                    )}
                  </p>
                  <p className="num text-[12.5px] text-ink-dim">
                    {p.months} လ · {fmtDay(p.periodTo)} အထိ · {p.recordedByName} · {fmtDay(p.createdAt)}
                    {p.reference ? ` · #${p.reference}` : ""}
                  </p>
                </div>
                <p className="num shrink-0 text-right text-[15px] font-bold">{fmt(p.amount)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="text-[12.5px] leading-[1.6] text-ink-dim">ငွေ မပေးတဲ့ဆိုင်ကို အလိုလို မပိတ်ပါ။ ပိတ်ချင်ရင် ဆိုင်ကို နှိပ်ပြီး ပိတ်ပါ။</p>
    </div>
  );
}

/* Status with an icon and a label, never colour alone. */
function InvoiceBadge({ status }: { status: InvoiceStatus }) {
  const s = {
    paid: { cls: "bg-emerald-50 text-emerald-800", d: "M5 12.5l4.5 4.5L19 7.5" },
    unpaid: { cls: "bg-amber-50 text-amber-800", d: "M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" },
    void: { cls: "bg-[#f1edef] text-ink-dim", d: "M6 6l12 12M18 6L6 18" },
  }[status];
  return (
    <span className={`mt-0.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold ${s.cls}`}>
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={s.d} />
      </svg>
      {invoiceStatusLabel[status]}
    </span>
  );
}

function DueRow({ d, prices, full }: { d: DueShop; prices: PackagePrices; full: boolean }) {
  const badge =
    d.state === "overdue"
      ? { tone: "bg-red-50 text-red-700", text: `${d.days} ရက် ကျော်ပြီ` }
      : d.state === "none"
        ? { tone: "bg-[#f1edef] text-ink-dim", text: "ငွေရတဲ့ မှတ်တမ်း မရှိ" }
        : d.state === "soon"
          ? { tone: "bg-amber-50 text-amber-800", text: d.days === 0 ? "ဒီနေ့ ကုန်မယ်" : `${d.days} ရက်နေရင် ကုန်မယ်` }
          : { tone: "bg-sky-50 text-sky-800", text: (d.days ?? 0) <= 0 ? "Demo ကုန်ပြီ" : `Demo · ${d.days} ရက် ကျန်` };
  return (
    <li className="flex flex-col gap-3 px-1 py-3.5 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        {full ? (
          <Link href={`/admin/shops/${d.id}`} className="block truncate text-[15px] font-semibold hover:text-pink-700 hover:underline">
            {d.name}
          </Link>
        ) : (
          <p className="truncate text-[15px] font-semibold">{d.name}</p>
        )}
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-dim">
          <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold ${badge.tone}`}>{badge.text}</span>
          <span className="num">လစဉ် {fmt(d.price)} ကျပ်</span>
          {d.paidUntil ? <span className="num">· {fmtDay(d.paidUntil)} အထိ ပေးပြီး</span> : null}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
        <IssueInvoiceButton shop={{ id: d.id, name: d.name, prices }} />
        <RecordPaymentButton shop={{ id: d.id, name: d.name, prices, paidUntil: d.paidUntil }} />
      </div>
    </li>
  );
}

function BillingSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mt-6 space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} className="p-4" />
        ))}
      </div>
      <div className="rounded-3xl bg-white p-6 ring-1 ring-black/[.06]">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="mt-4 h-[50px] rounded-2xl" />
      </div>
      <div className="rounded-3xl bg-white p-6 ring-1 ring-black/[.06]">
        <Skeleton className="h-5 w-28" />
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[84px] rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="rounded-3xl bg-white p-6 ring-1 ring-black/[.06]">
        <Skeleton className="h-5 w-40" />
        <div className="mt-3 divide-y divide-black/[.05]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="py-1.5">
              <SkeletonRow />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
