import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { ExtrasBreakdown } from "@/app/_components/extras-breakdown";
import { Card } from "@/app/_components/ui/card";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { fmtYmd, parseRange, presetLabel } from "@/lib/date-range";
import { getExtrasReport } from "@/lib/extras-data";
import { accessOf, requireShop } from "@/lib/session";
import { change } from "@/lib/shop-dashboard-data";
import { shopMoney, shopSettings } from "@/lib/shop-settings";
import type { Money } from "@/lib/currency";
import { PresetsEditor } from "./presets-editor";

export const metadata: Metadata = { title: "အပိုကုန်ကျစရိတ် — EasyPOS" };

export default function ExtrasPage({ searchParams }: PageProps<"/app/extras">) {
  return (
    <Suspense fallback={<ExtrasSkeleton />}>
      <ExtrasBody searchParams={searchParams} />
    </Suspense>
  );
}

const receipt = (n: number | null) => (n ? `#${String(n).padStart(5, "0")}` : "ပြေစာ");

function ago(min: number) {
  if (min < 1) return "အခုလေးတင်";
  if (min < 60) return `${min} မိနစ်က`;
  if (min < 1440) return `${Math.floor(min / 60)} နာရီက`;
  return `${Math.floor(min / 1440)} ရက်က`;
}

async function ExtrasBody({ searchParams }: { searchParams: PageProps<"/app/extras">["searchParams"] }) {
  const { shop, actor } = await requireShop({ perm: "reports" });
  const m = shopMoney(shop);
  const sp = await searchParams;
  const range = parseRange(sp.range || sp.from ? sp : { range: "month" });
  const d = await getExtrasReport(shop.id, range);
  const presets = shopSettings(shop.settings).extras;
  const period = range.preset === "custom" ? `${fmtYmd(range.from)} – ${fmtYmd(range.to)}` : presetLabel[range.preset];
  const delta = change(d.total, d.previous);
  const share = d.allOrders ? Math.round((d.orders / d.allOrders) * 100) : 0;
  const top = d.byLabel[0];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">အပိုကုန်ကျစရိတ်</h1>
          <p className="text-[13.5px] leading-[1.6] text-ink-dim">ဘေလ်ပေါ် ထပ်ပေါင်းတဲ့ ပို့ခ၊ ထုပ်ပိုးခ၊ Service charge စတာတွေ</p>
        </div>
        <DateRangePicker value={range} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Tile icon="money-bag" tint="bg-pink-50" label={`အပိုကုန်ကျစရိတ် ရငွေ · ${period}`} value={m.fmt(d.total)} unit={m.unit} delta={delta} />
        <Tile icon="receipt" tint="bg-sky-50" label="အပိုကုန်ကျစရိတ် ပါတဲ့ ဘေလ်" value={String(d.orders)} unit={`စောင် · ${share}%`} />
        <Tile icon="trophy" tint="bg-amber-50" label="အများဆုံး" value={top ? top.label : "—"} unit={top ? m.amt(top.amount) : ""} wide />
      </div>

      {/* Delivery fee: what bills charged minus what the shop paid couriers. */}
      <Card title="ပို့ခ အသားတင်" icon="truck" hint={period} action={<Link href="/app/deliveries?tab=all" className="-my-2 inline-flex h-11 items-center whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-pink-700 hover:bg-pink-50">ပို့ဆောင်မှု →</Link>}>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          <FeeCell label="ဘေလ်မှာ ကောက်ရ" value={d.fees.charged} m={m} sign="+" tone="text-emerald-800" />
          <FeeCell label={`ဆိုင်က ကျခံ${d.fees.shopPaidN ? ` · ${d.fees.shopPaidN} ကြိမ်` : ""}`} value={d.fees.shopPaid} m={m} sign="−" tone="text-red-700" />
          <FeeCell label="အသားတင်" value={d.fees.net} m={m} strong />
        </dl>
        <p className="mt-3 text-[13px] leading-[1.6] text-ink-dim">
          Rider က ဝယ်သူဆီ တိုက်ရိုက် ကောက်သွားတာ <span className="num font-semibold text-pink-950">{m.fmt(d.fees.rider)}</span> {m.unit} — ဆိုင်ငွေ မဟုတ်လို့ အထဲ မပါပါ။
        </p>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="အမျိုးအစားအလိုက်" icon="bar-chart" hint={period}>
          <ExtrasBreakdown rows={d.byLabel} m={m} />
        </Card>
        <Card title="POS ခလုတ်များ" icon="sparkles">
          <PresetsEditor initial={presets} canEdit={accessOf(actor) === "owner"} />
        </Card>

        <Card title="အပိုကုန်ကျစရိတ် ပါတဲ့ ဘေလ်များ" icon="clipboard" hint={d.orders > d.bills.length ? `နောက်ဆုံး ${d.bills.length} စောင်` : undefined} className="md:col-span-2">
          {d.bills.length ? (
            <div className="@container">
              <ul className="grid gap-x-6 @[640px]:grid-cols-2">
                {d.bills.map((b) => (
                  <li key={b.id} className="border-b border-black/[.06]">
                    <Link href={`/app/orders/${b.id}`} className="-mx-2 flex items-start gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-[#f6f4f5]">
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className="num text-[14px] font-bold">{receipt(b.receiptNo)}</span>
                          <span className="min-w-0 truncate text-[14px] font-semibold">{b.customer ?? "လမ်းသွား ဖောက်သည်"}</span>
                        </span>
                        <span className="mt-1 flex flex-wrap gap-1.5">
                          {b.extras.map((x, i) => (
                            <span key={i} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-pink-50 px-2.5 py-0.5 text-[12.5px] font-semibold text-pink-900">
                              {x.label} <span className="num font-bold">{m.fmt(x.amount)}</span>
                            </span>
                          ))}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="num block text-[14px] font-bold">{m.fmt(b.total)}</span>
                        <span className="block text-[12px] text-ink-dim">{ago(b.minutesAgo)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="grid place-items-center gap-2 py-10 text-center">
              <Icon3D name="receipt" size={56} />
              <p className="max-w-sm text-[14px] leading-[1.7] text-ink-dim">ဒီကာလ အပိုကုန်ကျစရိတ် ပါတဲ့ ဘေလ် မရှိသေးပါ။ ငွေရှင်းတဲ့အခါ “+ အပိုကုန်ကျစရိတ်” ကနေ ထည့်ပါ။</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Tile({ icon, tint, label, value, unit, delta, wide }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; delta?: number | null; wide?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5 ${wide ? "max-lg:col-span-2" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
          <Icon3D name={icon} size={32} />
        </span>
        {delta !== undefined && delta !== null ? (
          <span className={`num whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-semibold ${delta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`} title="အရင် ကာလနဲ့ ယှဉ်ရင်">
            {delta >= 0 ? "↑" : "↓"} {Math.abs(delta)}%
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[13px] leading-[1.6] text-ink-dim">{label}</p>
      <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
        <span className="num break-words text-[22px] font-bold leading-tight sm:text-[26px]">{value}</span>
        <span className="text-[12.5px] text-ink-dim">{unit}</span>
      </p>
    </div>
  );
}

function FeeCell({ label, value, m, sign, tone = "", strong }: { label: string; value: number; m: Money; sign?: "+" | "−"; tone?: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 rounded-2xl px-4 py-3 sm:block ${strong ? "bg-pink-50 ring-1 ring-pink-200/70" : "bg-[#faf7f8]"}`}>
      <dt className="text-[13px] leading-[1.6] text-ink-dim">{label}</dt>
      <dd className={`num whitespace-nowrap font-bold ${strong ? "text-[22px] sm:text-[26px]" : "text-[18px] sm:text-[22px]"} ${value < 0 ? "text-red-700" : tone}`}>
        {sign && value ? `${sign} ` : ""}
        {m.fmt(value)} <span className="text-[12.5px] font-semibold text-ink-dim">{m.unit}</span>
      </dd>
    </div>
  );
}

function ExtrasSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-12 w-56 rounded-xl" />
        <Skeleton className="h-11 w-48 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Skeleton className="h-[148px] rounded-3xl" />
        <Skeleton className="h-[148px] rounded-3xl" />
        <Skeleton className="h-[148px] rounded-3xl max-lg:col-span-2" />
      </div>
      <Skeleton className="h-[220px] rounded-3xl sm:h-[188px]" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-[320px] rounded-3xl" />
        <Skeleton className="h-[320px] rounded-3xl" />
        <Skeleton className="h-[360px] rounded-3xl md:col-span-2" />
      </div>
    </div>
  );
}
