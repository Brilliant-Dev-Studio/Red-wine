import Link from "next/link";
import { eq } from "drizzle-orm";
import { MethodMark } from "@/app/_components/payment-method";
import { dueState, shopPayments } from "@/lib/billing";
import { db } from "@/lib/db";
import { shop as shopTable, type PaymentMethod } from "@/lib/db/schema";
import { IssueInvoiceButton, RecordPaymentButton, UndoPaymentButton } from "../../billing/billing-client";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Skeleton, SkeletonRow } from "@/app/_components/ui/skeleton";
import { fmtYmd, parseRange, presetLabel } from "@/lib/date-range";
import { fmtMMK, PACKAGE_NAME, PERIODS, perMonth, periodLabel, standardMonthly, STAFF_LIMITS } from "@/lib/pricing";
import { getPackagePrices } from "@/lib/package-price";
import { describeAudit, auditTone } from "@/lib/audit-format";
import { requireAdmin } from "@/lib/session";
import {
  getShopDetail,
  getShopUsage,
  type ShopDetail,
} from "@/lib/shop-detail-data";
import { businessTypeLabel } from "@/lib/shop-labels";
import { Card } from "@/app/_components/ui/card";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { NewShopsColumns } from "../../overview-charts";
import { Avatar, StatusBadge } from "../shops-table";
import { NewBranchButton } from "../new-branch";
import {
  DeleteShop,
  HeaderActions,
  NoteForm,
  OwnerActions,
  StaffActions,
} from "./detail-client";

export default function ShopDetailPage({
  params,
  searchParams,
}: PageProps<"/admin/shops/[id]">) {
  return (
    <div className="mx-auto max-w-7xl">
      <Link
        href="/admin/shops"
        className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-full px-2 text-[14px] font-semibold text-ink-dim hover:text-pink-700"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M15 6l-6 6 6 6" />
        </svg>
        ဆိုင်များ
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Props = PageProps<"/admin/shops/[id]">;

async function Detail({
  params,
  searchParams,
}: {
  params: Props["params"];
  searchParams: Props["searchParams"];
}) {
  await requireAdmin();
  const { id } = await params;
  const range = parseRange(await searchParams);
  const [s, usage, prices] = await Promise.all([
    getShopDetail(id),
    getShopUsage(id, range),
    getPackagePrices(),
  ]);
  if (!s) notFound();
  const monthly = standardMonthly(prices);
  const seats = (role: "manager" | "cashier") => s.staff.filter((m) => m.role === role && m.status === "active").length;
  const main = s.family.find((f) => f.main);

  const rangeText = `${range.preset === "custom" ? "" : `${presetLabel[range.preset]} · `}${fmtYmd(range.from)} – ${fmtYmd(range.to, true)}`;
  const { idleDays } = s;

  return (
    <>
      {/* header */}
      <header className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="[&>span]:h-14 [&>span]:w-14 [&>span]:rounded-2xl [&>span]:text-[20px]">
            <Avatar name={s.name} />
          </span>
          <div className="min-w-0">
            <h1 className="break-words text-[clamp(1.4rem,2.4vw,1.9rem)]">
              {s.name}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12.5px]">
              <StatusBadge status={s.status} trialEndsAt={s.trialEndsAt} />
              <span className="rounded-full bg-[#f4f1f2] px-2.5 py-1 font-semibold text-ink-dim">
                {businessTypeLabel[s.businessType]}
              </span>
              {main && main.id !== s.id ? (
                <Link href={`/admin/shops/${main.id}`} className="inline-flex min-h-7 items-center rounded-full bg-sky-50 px-2.5 py-1 font-semibold text-sky-800 hover:bg-sky-100">
                  ဆိုင်ခွဲ · {main.name} →
                </Link>
              ) : s.family.length > 1 ? (
                <span className="rounded-full bg-sky-50 px-2.5 py-1 font-semibold text-sky-800">ပင်မဆိုင် · ဆိုင်ခွဲ {s.family.length - 1}</span>
              ) : null}
            </div>
          </div>
        </div>
        <HeaderActions
          shop={{
            id: s.id,
            name: s.name,
            status: s.status,
            businessType: s.businessType,
            phone: s.phone,
            address: s.address,
          }}
        />
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* main column */}
        <div className="min-w-0 space-y-4">
          <Card title="အသုံးပြုမှု" icon="bar-chart" hint={rangeText}>
            <div className="-mt-1 mb-4">
              <DateRangePicker value={range} />
            </div>
            {idleDays !== null && idleDays >= 7 ? (
              <p className="mb-4 flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-[13.5px] font-semibold text-amber-800">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M12 3l10 18H2zM12 10v4M12 17.5v.01" />
                </svg>
                <span>
                  <span className="num">{idleDays}</span> ရက် order မရှိပါ — ဆိုင်က
                  သုံးတာ ရပ်သွားပုံရတယ်
                </span>
              </p>
            ) : null}
            <div className="@container">
              <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
                <Stat
                  label="Order"
                  value={fmtMMK(usage.orders)}
                  foot={<Delta now={usage.orders} prev={usage.ordersPrev} />}
                />
                <Stat
                  label="ရောင်းရငွေ"
                  value={fmtMMK(usage.revenue)}
                  unit="ကျပ်"
                  foot={<Delta now={usage.revenue} prev={usage.revenuePrev} />}
                />
                <Stat
                  label="Order တစ်ခု ပျမ်းမျှ"
                  value={fmtMMK(usage.avgOrder)}
                  unit="ကျပ်"
                />
                <Stat
                  label="နောက်ဆုံး ရောင်းချိန်"
                  value={s.lastSaleAt ? ago(s.lastSaleAt) : "မရှိသေး"}
                  small
                  foot={
                    <span className="flex flex-wrap gap-x-2 text-[12px] text-ink-dim">
                      <span className="whitespace-nowrap">
                        Product{" "}
                        <span className="num font-semibold text-pink-950">
                          {s.products}
                        </span>
                      </span>
                      <span className="whitespace-nowrap">
                        Service{" "}
                        <span className="num font-semibold text-pink-950">
                          {s.services}
                        </span>
                      </span>
                    </span>
                  }
                />
              </div>
            </div>
            <div className="mt-5">
              <p className="mb-1 text-[13px] font-semibold text-ink-dim">
                {usage.granularity === "week" ? "အပတ်" : "ရက်"}အလိုက် order
              </p>
              <NewShopsColumns
                buckets={usage.buckets}
                granularity={usage.granularity}
                unit="order"
                caption="Order"
              />
            </div>
          </Card>

          <Card
            title="Staff များ"
            icon="people"
            hint={`Manager ${seats("manager")}/${STAFF_LIMITS.manager} · Cashier ${seats("cashier")}/${STAFF_LIMITS.cashier}`}
          >
            <StaffList s={s} />
          </Card>

          <Card title="လုပ်ဆောင်ချက် မှတ်တမ်း" icon="clipboard">
            <History items={s.history} />
          </Card>
        </div>

        {/* side column: 2-up on tablets, stacked beside the main column on desktop */}
        <div className="grid min-w-0 content-start gap-4 md:grid-cols-2 lg:grid-cols-1">
          <Card title="ဆိုင်အချက်အလက်" icon="store">
            <dl className="divide-y divide-black/[.05] text-[14px]">
              <Row
                k="ဖုန်း"
                v={
                  s.phone ? (
                    <a
                      href={`tel:${s.phone.replace(/\s/g, "")}`}
                      className="num font-semibold text-pink-700 hover:underline"
                    >
                      {s.phone}
                    </a>
                  ) : null
                }
              />
              <Row k="လိပ်စာ" v={s.address} />
              <Row
                k="ဖွင့်တဲ့ရက်"
                v={<span className="num">{fmtDate(s.createdAt)}</span>}
              />
              <Row k="ဖွင့်ပေးသူ" v={s.createdByName} />
              {s.status === "demo" ? (
                <Row
                  k="Demo ကုန်မယ့်ရက်"
                  v={
                    s.trialEndsAt ? (
                      <span className="num">{fmtDate(s.trialEndsAt)}</span>
                    ) : null
                  }
                />
              ) : null}
              <Row
                k="Shop ID"
                v={
                  <span className="num select-all break-all text-[12px] text-ink-dim">
                    {s.id}
                  </span>
                }
              />
            </dl>
          </Card>

          <Card id="owner" className="scroll-mt-24" title="ဆိုင်ရှင် account" icon="key">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#f4f1f2] text-[15px] font-bold text-ink-dim">
                {Array.from(s.owner.name)[0]}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{s.owner.name}</p>
                <p className="truncate text-[13px] text-ink-dim">
                  {s.owner.email}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[12px] font-semibold">
              {s.owner.banned ? (
                <Chip tone="red" d="M6 6l12 12M18 6L6 18">
                  Login ပိတ်ထား
                </Chip>
              ) : (
                <Chip tone="green" d="M5 12.5l4.5 4.5L19 7.5">
                  Login ဝင်လို့ရ
                </Chip>
              )}
              {s.owner.mustChangePassword ? (
                <Chip
                  tone="amber"
                  d="M12 7v5M12 16v.01M12 21a9 9 0 100-18 9 9 0 000 18z"
                >
                  Password ပြောင်းရန် စောင့်ဆဲ
                </Chip>
              ) : null}
            </div>
            <p className="mt-4 text-[12.5px] font-semibold text-ink-dim">
              ဝင်ထားတဲ့ device
            </p>
            {s.devices.length === 0 ? (
              <p className="mt-1 text-[13.5px] text-ink-dim">
                ဘယ် device မှာမှ ဝင်မထားပါ။
              </p>
            ) : (
              <ul className="mt-1 divide-y divide-black/[.05]">
                {s.devices.map((d) => {
                  const ua = parseUA(d.userAgent);
                  return (
                    <li key={d.id} className="flex items-center gap-3 py-2.5">
                      <svg
                        viewBox="0 0 24 24"
                        className="h-5 w-5 shrink-0 text-ink-dim"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                      >
                        <path
                          d={
                            ua.mobile
                              ? "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2"
                              : "M3 5h18v11H3zM8 20h8M12 16v4"
                          }
                        />
                      </svg>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-semibold">
                          {ua.label}
                        </p>
                        <p className="num truncate text-[12px] text-ink-dim">
                          {ago(d.lastSeen)}
                          {d.ip ? ` · ${d.ip}` : ""}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <OwnerActions
              shopId={s.id}
              email={s.owner.email}
              devices={s.devices.length}
            />
            <p className="mt-3 text-[12px] leading-relaxed text-ink-dim">
              Password ကို ဘယ်သူမှ ပြန်ကြည့်လို့ မရပါ (hash နဲ့ သိမ်းထား)။ မေ့သွားရင် reset
              လုပ်ပေးပါ။
            </p>
          </Card>

          <Card title="ဆိုင်ခွဲများ" icon="store" hint={`ဆိုင် ${s.family.length} ဆိုင် · package တစ်ဆိုင်ချင်း ကောက်`}>
            <ul className="-mt-1 divide-y divide-black/[.05]">
              {s.family.map((f) => {
                const here = f.id === s.id;
                return (
                  <li key={f.id}>
                    <Link
                      href={`/admin/shops/${f.id}`}
                      aria-current={here ? "page" : undefined}
                      className={`-mx-2 flex min-h-12 items-center gap-3 rounded-xl px-2 py-2 ${here ? "bg-pink-50/60" : "hover:bg-[#faf8f9]"}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold">{f.name}</span>
                        <span className="block text-[12px] text-ink-dim">
                          {f.main ? "ပင်မဆိုင်" : "ဆိုင်ခွဲ"} · <span className="num">{fmtMMK(monthly)}</span> ကျပ်/လ
                        </span>
                      </span>
                      <StatusBadge status={f.status} trialEndsAt={null} />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {s.family.length > 1 ? (
              <p className="num mt-2 flex justify-between gap-3 border-t border-black/[.06] pt-2 text-[13px] font-semibold">
                <span>လစဉ် စုစုပေါင်း (ပိတ်ထားတာ မပါ)</span>
                <span className="whitespace-nowrap">{fmtMMK(s.family.filter((f) => f.status !== "suspended").length * monthly)} ကျပ်</span>
              </p>
            ) : null}
            <div className="mt-3">
              <NewBranchButton parentId={s.id} ownerEmail={s.owner.email} prices={prices} detailLinks />
            </div>
          </Card>

          <Card title="Admin မှတ်စု" icon="memo" hint="Admin တွေပဲ မြင်ရ">
            <NoteForm shopId={s.id} />
            {s.notes.length ? (
              <ul className="mt-4 max-h-[320px] space-y-3 overflow-y-auto pr-1">
                {s.notes.map((n) => (
                  <li key={n.id} className="rounded-2xl bg-[#faf8f9] px-4 py-3">
                    <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed">
                      {n.body}
                    </p>
                    <p className="num mt-1 text-[12px] text-ink-dim">
                      {n.authorName} · {fmtDateTime(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Suspense fallback={<Skeleton className="h-[220px] rounded-3xl" />}>
            <BillingCard shopId={s.id} name={s.name} />
          </Suspense>

          <Card title="Danger zone" icon="warning" className="ring-red-100">
            <div className="grid gap-2">
              <a
                href={`/admin/shops/${s.id}/export`}
                download
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
                </svg>
                Data export (JSON)
              </a>
              <DeleteShop shopId={s.id} name={s.name} />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

/* ---------- pieces ---------- */

function Stat({
  label,
  value,
  unit,
  foot,
  small,
}: {
  label: string;
  value: string;
  unit?: string;
  foot?: ReactNode;
  small?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-[#faf8f9] p-3.5 ring-1 ring-black/[.04]">
      <p className="text-[12.5px] text-ink-dim">{label}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-1">
        <span
          className={`num font-bold leading-tight ${small ? "text-[17px]" : "text-[22px]"}`}
        >
          {value}
        </span>
        {unit ? <span className="text-[12px] text-ink-dim">{unit}</span> : null}
      </p>
      {foot ? <div className="mt-1.5">{foot}</div> : null}
    </div>
  );
}

function Delta({ now, prev }: { now: number; prev: number }) {
  if (prev === 0 && now === 0)
    return <span className="text-[12px] text-ink-dim">အရင်ကာလလည်း 0</span>;
  const up = now >= prev;
  const pct = prev === 0 ? null : Math.round(((now - prev) / prev) * 100);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ${up ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-3 w-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d={up ? "M12 19V5M5 12l7-7 7 7" : "M12 5v14M5 12l7 7 7-7"} />
      </svg>
      <span className="num">
        {pct === null ? "အသစ်" : `${pct > 0 ? "+" : ""}${pct}%`}
      </span>
      <span className="sr-only">{up ? "အရင်ကာလထက် တက်" : "အရင်ကာလထက် ကျ"}</span>
    </span>
  );
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-ink-dim">{k}</dt>
      <dd className="min-w-0 text-right font-medium">
        {v ?? <span className="text-ink-dim/60">—</span>}
      </dd>
    </div>
  );
}

function Chip({
  tone,
  d,
  children,
}: {
  tone: "green" | "amber" | "red";
  d: string;
  children: ReactNode;
}) {
  const cls = {
    green: "bg-emerald-50 text-emerald-800",
    amber: "bg-amber-50 text-amber-800",
    red: "bg-red-50 text-red-700",
  }[tone];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${cls}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d={d} />
      </svg>
      {children}
    </span>
  );
}

function StaffList({ s }: { s: ShopDetail }) {
  if (s.staff.length === 0) {
    return (
      <div className="grid place-items-center py-8 text-center">
        <Icon3D name="people" size={56} />
        <p className="mt-3 text-[14.5px] font-semibold">Staff မရှိသေးပါ</p>
        <p className="mt-0.5 max-w-xs text-[13px] text-ink-dim">
          ဆိုင်ရှင်က POS app ထဲကနေ staff ထည့်ပါမယ်။ Staff တွေက PIN ဂဏန်း ၆ လုံးနဲ့ ဝင်ပါမယ်။
        </p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-black/[.05]">
      {s.staff.map((m) => (
        <li key={m.id} className="flex items-center gap-3 py-3">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-[14px] font-bold ${m.status === "active" ? "bg-pink-50 text-pink-700" : "bg-[#f4f1f2] text-ink-dim"}`}
          >
            {Array.from(m.name)[0]}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span
                className={`truncate text-[14.5px] font-semibold ${m.status === "disabled" ? "text-ink-dim line-through decoration-1" : ""}`}
              >
                {m.name}
              </span>
              <span className="whitespace-nowrap rounded-full bg-[#f4f1f2] px-2 py-0.5 text-[11.5px] font-semibold text-ink-dim">
                {m.role === "manager" ? "Manager" : "Cashier"}
              </span>
              {m.status === "disabled" ? (
                <span className="whitespace-nowrap rounded-full bg-red-50 px-2 py-0.5 text-[11.5px] font-semibold text-red-700">
                  ပိတ်ထား
                </span>
              ) : null}
            </p>
            <p className="num mt-0.5 truncate text-[12px] text-ink-dim">
              {m.lastLoginAt ? `နောက်ဆုံး ဝင်တာ ${ago(m.lastLoginAt)}` : "မဝင်ဖူးသေး"}
            </p>
          </div>
          <StaffActions
            shopId={s.id}
            staffId={m.id}
            name={m.name}
            status={m.status}
          />
        </li>
      ))}
    </ul>
  );
}

async function BillingCard({ shopId, name }: { shopId: string; name: string }) {
  const [[row], payments] = await Promise.all([
    db.select({ paidUntil: shopTable.paidUntil }).from(shopTable).where(eq(shopTable.id, shopId)),
    shopPayments(shopId, 12),
  ]);
  const paidUntil = row?.paidUntil?.toISOString() ?? null;
  const due = dueState(row?.paidUntil ?? null);
  const prices = await getPackagePrices();
  return (
    <Card title="Billing" icon="credit-card">
      <dl className="divide-y divide-black/[.05] text-[14px]">
        <Row k="Package" v={PACKAGE_NAME} />
        {PERIODS.map((p) => (
          <Row
            key={p}
            k={periodLabel(p)}
            v={
              <span className="num">
                {fmtMMK(prices[p])} ကျပ် <span className="text-ink-dim">(တစ်လ {fmtMMK(perMonth(prices[p], p))})</span>
              </span>
            }
          />
        ))}
        <Row
          k="ပေးပြီးတဲ့ရက်"
          v={
            paidUntil ? (
              <span className={`num font-semibold ${due.state === "overdue" ? "text-red-700" : due.state === "soon" ? "text-amber-800" : ""}`}>
                {fmtDate(paidUntil)} အထိ
                {due.state === "overdue" ? ` · ${due.days} ရက် ကျော်` : due.state === "soon" ? ` · ${due.days} ရက် ကျန်` : ""}
              </span>
            ) : (
              <span className="text-ink-dim">မှတ်တမ်း မရှိ</span>
            )
          }
        />
      </dl>
      <div className="mt-4">
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1">
          <RecordPaymentButton full shop={{ id: shopId, name, prices, paidUntil }} />
          <IssueInvoiceButton full shop={{ id: shopId, name, prices }} />
        </div>
      </div>
      {payments.length ? (
        <>
          <ul className="mt-4 max-h-[280px] space-y-2 overflow-y-auto pr-1">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-[#faf8f9] px-3 py-2.5">
                <MethodMark id={p.method as PaymentMethod} size={30} />
                <div className="min-w-0 flex-1">
                  <p className="num text-[14px] font-semibold">
                    {fmtMMK(p.amount)} ကျပ် · {p.months} လ
                  </p>
                  <p className="num truncate text-[12px] text-ink-dim">
                    {fmtDate(p.periodTo)} အထိ · {p.recordedByName} · {fmtDate(p.createdAt)}
                    {p.reference ? ` · #${p.reference}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-end">
            <UndoPaymentButton shopId={shopId} label={`${fmtMMK(payments[0].amount)} ကျပ် (${payments[0].months} လ)`} />
          </div>
        </>
      ) : null}
    </Card>
  );
}

function History({ items }: { items: ShopDetail["history"] }) {
  if (items.length === 0)
    return (
      <p className="py-6 text-center text-[14px] text-ink-dim">
        မှတ်တမ်း မရှိသေးပါ။
      </p>
    );
  return (
    <ol className="relative max-h-[420px] space-y-0 overflow-y-auto pr-1">
      {items.map((h, i) => (
        <li key={h.id} className="relative flex gap-3 pb-4">
          {i < items.length - 1 ? (
            <span
              aria-hidden
              className="absolute left-[7px] top-5 h-full w-px bg-black/[.08]"
            />
          ) : null}
          <span
            aria-hidden
            className={`relative mt-1.5 h-[15px] w-[15px] shrink-0 rounded-full border-[3px] border-white ring-1 ${auditTone(h.action)}`}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold">
              {h.label}
              {describeAudit(h) ? (
                <span className="font-normal text-ink-dim">
                  {" "}
                  · {describeAudit(h)}
                </span>
              ) : null}
            </p>
            <p className="num text-[12px] text-ink-dim">
              {h.actorName} · {fmtDateTime(h.createdAt)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ---------- formatting ---------- */

function fmtDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Yangon",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}
function fmtDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Yangon",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}
function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (m < 1) return "အခုလေးတင်";
  if (m < 60) return `${m} မိနစ်အရင်`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} နာရီအရင်`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} ရက်အရင်`;
  return fmtDate(iso);
}
function parseUA(ua: string | null) {
  if (!ua) return { label: "မသိ device", mobile: false };
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : /node|undici/i.test(ua)
            ? "Script"
            : "Browser";
  const os = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Windows/.test(ua)
            ? "Windows"
            : /Linux/.test(ua)
              ? "Linux"
              : "";
  return {
    label: os ? `${browser} · ${os}` : browser,
    mobile: /iPhone|Android|Mobile/.test(ua),
  };
}

/* ---------- skeleton ---------- */

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဆိုင်အချက်အလက် ဖွင့်နေပါတယ်" className="mt-2">
      <div className="flex flex-col gap-4 lg:flex-row lg:justify-between">
        <div className="flex items-center gap-3.5">
          <Skeleton className="h-14 w-14 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-6 w-56 rounded-full" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-11 w-32 rounded-full" />
          ))}
        </div>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-4">
          <div className="rounded-3xl bg-white p-5 ring-1 ring-black/[.06] sm:p-6">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="mt-4 h-[52px] w-full rounded-2xl sm:w-[480px]" />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-[92px] rounded-2xl" />
              ))}
            </div>
            <Skeleton className="mt-5 h-56 w-full rounded-2xl sm:h-64" />
          </div>
          <div className="rounded-3xl bg-white px-5 py-3 ring-1 ring-black/[.06] sm:px-6">
            {[0, 1, 2].map((i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        </div>
        <div className="grid content-start gap-4 md:grid-cols-2 lg:grid-cols-1">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-black/[.06] sm:p-6"
            >
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-3/5" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
