import { canEditOrder } from "@/lib/permissions";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { MethodMark, methodLabel } from "@/app/_components/payment-method";
import { Card } from "@/app/_components/ui/card";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { deliveriesForSale } from "@/lib/deliveries-data";
import { getOrder } from "@/lib/orders-data";
import { has, requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { fxLabel, money } from "@/lib/currency";
import { LabelButton, PrintButton, SaveButton } from "../print-button";
import { Status } from "../status";

export const metadata: Metadata = { title: "အော်ဒါ — EasyPOS" };

export default function OrderPage({ params }: PageProps<"/app/orders/[id]">) {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      <OrderData params={params} />
    </Suspense>
  );
}

const SEND_LABEL = { pending: "ပို့ရန်", sent: "လမ်းမှာ", delivered: "ရောက်ပြီ ✓", returned: "ပြန်လာ", cancelled: "ပယ်ဖျက်" } as const;

const when = (d: Date) =>
  d.toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

async function OrderData({ params }: { params: Promise<{ id: string }> }) {
  const { shop, actor } = await requireShop();
  const m = shopMoney(shop);
  const showCost = has(actor, "viewCost");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [o, sends] = await Promise.all([getOrder(shop.id, id), deliveriesForSale(shop.id, id)]);
  if (!o) notFound();
  const send = sends.find((d) => d.status !== "cancelled") ?? null;
  const s = o.sale;
  const no = s.receiptNo ? `#${String(s.receiptNo).padStart(5, "0")}` : "ပြေစာ";
  const paid = o.payments.reduce((t, p) => t + p.amount, 0);
  const profit = s.total - s.cost;
  const commission = o.lines.reduce((t, l) => t + l.commission, 0);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div>
        <Link href="/app/orders" className="-ml-2 inline-flex h-11 items-center gap-1 rounded-full px-2 text-[14px] font-semibold text-ink-dim hover:text-pink-700">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 6l-6 6 6 6" />
          </svg>
          အော်ဒါများ
        </Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="num text-[24px] leading-snug sm:text-[28px]">{no}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-dim">
              <span className="num">{when(s.createdAt)}</span>
              <Status due={s.due} m={m} />
              {o.ticketNo ? <span className="num rounded-full bg-sky-50 px-2 py-0.5 text-[12px] font-semibold text-sky-800">Ticket #{o.ticketNo}</span> : null}
              {o.staff ? <span className="whitespace-nowrap">ရောင်းသူ {o.staff}</span> : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full [&>a]:max-sm:flex-1 [&>a]:max-sm:justify-center">
            {canEditOrder(actor.perms) && <Link href={`/app/orders/${s.id}/edit`} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-pink-50 px-4 text-sm font-semibold text-pink-700">အော်ဒါ ပြင်မယ်</Link>}
            {has(actor, "refund") && <Link href={`/app/returns?receipt=${s.receiptNo ?? s.id}`} className="inline-flex min-h-11 items-center rounded-full bg-pink-50 px-4 text-sm font-semibold text-pink-700">ပြန်အပ် / လဲလှယ်</Link>}
            {!send ? (
              <Link href={`/app/deliveries?new=${s.id}`} className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2]">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
                </svg>
                ပို့မယ်
              </Link>
            ) : null}
            <LabelButton id={s.id} />
            <SaveButton id={s.id} kind="png" />
            <SaveButton id={s.id} kind="pdf" />
            <PrintButton id={s.id} />
          </div>
        </div>
      </div>

      {send ? (
        <section aria-label="ပို့ဆောင်မှု" className="flex flex-col gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:flex-row sm:items-center sm:p-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-50">
            <Icon3D name="truck" size={30} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-[1.5] text-ink-dim">ပို့ဆောင်မှု</p>
            <p className="text-[16px] font-bold leading-[1.6]">
              {SEND_LABEL[send.status]}
              {send.courier ? <span className="font-semibold text-ink-dim"> · {send.courier}</span> : null}
            </p>
            <p className="num truncate text-[13px] leading-[1.5] text-ink-dim">
              {send.trackingNo ? `${send.trackingNo} · ` : ""}
              {send.cod ? `COD ${m.fmt(send.cod)}${send.codSettledAt ? " · ငွေရပြီ ✓" : ""}` : "ငွေချေပြီး"}
            </p>
          </div>
          <Link href="/app/deliveries?tab=all" className="flex h-12 w-full items-center justify-center whitespace-nowrap rounded-2xl px-5 text-[14.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2] sm:w-auto">
            ပို့ဆောင်မှု ကြည့်မယ်
          </Link>
        </section>
      ) : null}

      {s.due > 0 ? (
        <section aria-label="ကျန်သေးတဲ့ အကြွေး" className="flex flex-col gap-3 rounded-3xl bg-amber-50 p-4 ring-1 ring-amber-200 sm:flex-row sm:items-center sm:p-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/70">
            <Icon3D name="money-bag" size={32} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-[1.5] text-amber-900">ဒီပြေစာမှာ ကျန်သေးတဲ့ အကြွေး</p>
            <p className="num text-[22px] font-bold leading-snug text-amber-950">
              {m.fmt(s.due)} <span className="text-[13px] font-semibold">{m.unit}</span>
            </p>
            {o.customer?.name ? <p className="truncate text-[13px] leading-[1.5] text-amber-900">{o.customer.name} ယူသွားတာ</p> : null}
          </div>
          {o.customer?.id ? (
            <Link
              href={`/app/credit?pay=${o.customer.id}&bill=${s.id}`}
              className="btn-primary flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-6 text-[15px] font-semibold sm:w-auto"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 7h18v10H3zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
              </svg>
              အကြွေး ဆပ်မယ်
            </Link>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
        <div className="min-w-0 space-y-4">
          <Card title="ပစ္စည်းများ" icon="package" hint={`${s.itemCount} ခု`}>
            <ol className="-mx-1 divide-y divide-black/[.05]">
              {o.lines.map((l, i) => {
                const body = (
                  <>
                    <span className="num w-5 shrink-0 text-right text-[12.5px] text-ink-dim">{i + 1}</span>
                    <ItemThumb src={l.imageUrl} name={l.name} size={48} className="rounded-[14px] ring-1 ring-black/[.05]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold">{l.name}</span>
                      <span className="num block text-[12.5px] text-ink-dim">
                        {l.qty} {l.unit ?? ""} × {m.fmt(l.price)}
                      </span>
                      {l.staff ? (
                        <span className="mt-1 inline-flex flex-wrap items-center gap-1 text-[12px]">
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-800">{l.staff}</span>
                          {l.commission ? <span className="num text-ink-dim">commission {m.fmt(l.commission)}</span> : null}
                        </span>
                      ) : null}
                    </span>
                    <span className="num shrink-0 text-[15px] font-bold">{m.fmt(l.price * l.qty)}</span>
                  </>
                );
                return (
                  <li key={l.id}>
                    {l.itemId && l.kind ? (
                      <Link href={`/app/${l.kind === "service" ? "services" : "products"}/${l.itemId}`} className="flex items-center gap-3 rounded-2xl px-1 py-3 hover:bg-[#fcf8f9]">
                        {body}
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3 px-1 py-3">{body}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </Card>

          <Card title="ငွေပေးချေမှု" icon="credit-card">
            {o.payments.length ? (
              <ul className="space-y-2">
                {o.payments.map((p, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-2xl bg-[#faf7f8] px-3 py-2.5">
                    <MethodMark id={p.method} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold">
                        {methodLabel(p.method)}
                        {p.kind === "repay" ? <span className="whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-800">အကြွေး ပြန်ဆပ်</span> : null}
                      </span>
                      {p.fxCurrency && p.fxAmount && p.fxRate ? (
                        <span className="num block text-[12.5px] font-semibold text-sky-800">
                          {money(p.fxCurrency).amt(p.fxAmount)} · {fxLabel(m, money(p.fxCurrency), p.fxRate)}
                          {p.fxChange ? ` · အမ်း ${m.amt(p.fxChange)}` : ""}
                        </span>
                      ) : null}
                      <span className="num block text-[12px] text-ink-dim">{when(p.at)}</span>
                    </span>
                    <span className="num text-[15px] font-bold">{m.fmt(p.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900">ငွေ မပေးရသေးပါ — အကြွေး အပြည့်</p>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <section aria-label="ငွေစာရင်း" className="rounded-3xl bg-white p-5 ring-1 ring-black/[.06] sm:p-6">
            <dl className="num space-y-2 text-[14px]">
              <Line k="ပစ္စည်း စုစုပေါင်း" v={m.fmt(o.subtotal)} />
              {s.discount ? <Line k="လျှော့ဈေး" v={`− ${m.fmt(s.discount)}`} className="text-emerald-800" /> : null}
              {s.extras.map((x, i) => (
                <Line key={i} k={x.label} v={`+ ${m.fmt(x.amount)}`} />
              ))}
              <div className="flex items-baseline justify-between border-t border-dashed border-black/10 pt-3">
                <dt className="text-[15px] font-semibold">ကျသင့်ငွေ</dt>
                <dd className="text-[24px] font-bold">
                  {m.fmt(s.total)} <span className="text-[12px] font-semibold text-ink-dim">{m.unit}</span>
                </dd>
              </div>
              <Line k="ပေးပြီး" v={m.fmt(paid)} />
              {s.due ? <Line k="ကျန်သေးတဲ့ အကြွေး" v={m.fmt(s.due)} className="font-semibold text-amber-900" /> : null}
              {s.tip ? <Line k={`Tip${o.tipStaff ? ` · ${o.tipStaff}` : ""}`} v={m.fmt(s.tip)} className="text-violet-800" /> : null}
            </dl>
            <div className={`mt-4 grid gap-2 border-t border-black/[.06] pt-4 text-[12.5px] ${showCost ? "grid-cols-2" : "grid-cols-1"}`}>
              {showCost ? (
                <div className="rounded-2xl bg-[#faf7f8] px-3 py-2">
                  <p className="text-ink-dim">အမြတ်</p>
                  <p className={`num text-[15px] font-bold ${profit < 0 ? "text-red-700" : ""}`}>{m.fmt(profit)}</p>
                </div>
              ) : null}
              <div className="rounded-2xl bg-[#faf7f8] px-3 py-2">
                <p className="text-ink-dim">Commission</p>
                <p className="num text-[15px] font-bold">{m.fmt(commission)}</p>
              </div>
            </div>
          </section>

          <Card title="ဖောက်သည်" icon="people">
            {o.customer?.id ? (
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-pink-50 text-[16px] font-bold text-pink-700" aria-hidden>
                  {Array.from(o.customer.name)[0]}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold">{o.customer.name}</p>
                  {o.customer.phone ? (
                    <a href={`tel:${o.customer.phone}`} className="num text-[13.5px] font-semibold text-pink-700 underline">
                      {o.customer.phone}
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="text-[14px] text-ink-dim">ဧည့်သည် (ဖောက်သည် မမှတ်ထား)</p>
            )}
          </Card>

          {s.note ? (
            <Card title="မှတ်ချက်" icon="memo">
              <p className="whitespace-pre-line text-[14px] leading-relaxed">{s.note}</p>
            </Card>
          ) : null}
        </div>
      </div>

    </div>
  );
}

function Line({ k, v, className = "" }: { k: ReactNode; v: string; className?: string }) {
  return (
    <div className={`flex justify-between gap-3 ${className}`}>
      <dt className="text-ink-dim">{k}</dt>
      <dd className="font-semibold">{v}</dd>
    </div>
  );
}

function OrderSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <Skeleton className="h-6 w-28 rounded-lg" />
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-14 w-56 rounded-xl" />
        <Skeleton className="h-11 w-32 rounded-full" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
        <div className="space-y-4">
          <Skeleton className="h-[320px] rounded-3xl" />
          <Skeleton className="h-[140px] rounded-3xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-[300px] rounded-3xl" />
          <Skeleton className="h-[120px] rounded-3xl" />
        </div>
      </div>
    </div>
  );
}
