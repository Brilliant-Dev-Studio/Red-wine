import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { Card } from "@/app/_components/ui/card";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getCatalog, getItemDetail, type CatalogRow } from "@/lib/catalog-data";
import { deliveriesForItem } from "@/lib/deliveries-data";
import { errorsForItem } from "@/lib/errors-data";
import { priceHistory } from "@/lib/price-history";
import { fmtYmd, parseRange, presetLabel } from "@/lib/date-range";
import type { DeliveryStatus, ItemKind } from "@/lib/db/schema";
import type { Money } from "@/lib/currency";
import { stockBreakdown } from "@/lib/units";
import { has, requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { change } from "@/lib/shop-dashboard-data";
import { buildOptionLibrary } from "@/lib/option-library";
import { getOptionSets } from "@/lib/option-sets-data";
import { DetailActions } from "./detail-actions";
import { SoldColumns } from "./item-charts";

type Params = Promise<{ id: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

/** Shared by /app/products/[id] and /app/services/[id]. */
export function ItemDetailPage({ kind, params, searchParams }: { kind: ItemKind; params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail kind={kind} params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Detail({ kind, params, searchParams }: { kind: ItemKind; params: Params; searchParams: Search }) {
  const [{ shop, actor }, { id }, sp] = await Promise.all([requireShop({ perm: "catalog" }), params, searchParams]);
  const showCost = has(actor, "viewCost");
  const m = shopMoney(shop);
  const range = parseRange(sp);
  const [d, { categories, rows }, { sets }, sent, errs, priceLog] = await Promise.all([
    getItemDetail(shop.id, id, range),
    getCatalog(shop.id, kind),
    kind === "product" ? getOptionSets(shop.id) : { sets: [] },
    kind === "product" ? deliveriesForItem(shop.id, id) : null,
    kind === "product" && has(actor, "inventory") ? errorsForItem(shop.id, id) : null,
    priceHistory(id, 12),
  ]);
  const prices = priceLog.filter((p) => showCost || p.field === "price");
  if (!d || d.item.kind !== kind) notFound();

  const { item, totals, previous, variants } = d;
  const product = kind === "product";
  const listHref = product ? "/app/products" : "/app/services";
  const period = range.preset === "custom" ? `${fmtYmd(range.from)} – ${fmtYmd(range.to)}` : presetLabel[range.preset];
  const profitEach = item.price - item.cost;
  const margin = item.price ? Math.round((profitEach / item.price) * 100) : 0;
  const left = item.stock ?? 0;
  const state = left <= 0 ? "out" : left <= item.lowStockAt ? "low" : "in";

  const row: CatalogRow = {
    id: item.id,
    kind: item.kind,
    name: item.name,
    categoryId: item.categoryId,
    category: item.category,
    price: item.price,
    cost: showCost ? item.cost : 0, // the edit form never gets a cost the person may not see
    wholesalePrice: item.wholesalePrice,
    stock: item.stock,
    lowStockAt: item.lowStockAt,
    unit: item.unit,
    barcode: item.barcode,
    liveCode: item.liveCode,
    expiresOn: item.expiresOn,
    options: item.options,
    durationMin: item.durationMin,
    commissionPct: item.commissionPct,
    imageUrl: item.imageUrl,
    variants: variants.map((v) => ({ id: v.id, values: v.values, price: v.price, stock: v.stock, barcode: v.barcode })),
    units: d.units,
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* breadcrumb + heading */}
      <div>
        <Link href={listHref} className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-full px-2 text-[13.5px] font-semibold text-ink-dim hover:text-pink-700">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 6l-6 6 6 6" />
          </svg>
          {product ? "ကုန်ပစ္စည်းများ" : "ဝန်ဆောင်မှုများ"}
        </Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <ItemThumb src={item.imageUrl} name={item.name} size={72} className="rounded-2xl ring-1 ring-black/[.05]" />
            <div className="min-w-0">
              <h1 className="break-words text-[clamp(1.3rem,2.6vw,1.75rem)] leading-snug">{item.name}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold">
                {item.category && item.categoryId ? (
                  <Link href={`${listHref}?cat=${item.categoryId}`} className="inline-flex min-h-8 items-center rounded-full bg-pink-50 px-2.5 py-1 text-pink-800 hover:bg-pink-100" title="ဒီအုပ်စုထဲက ပစ္စည်းတွေ">
                    {item.category} →
                  </Link>
                ) : null}
                {product ? <StockChip state={state} /> : null}
                {item.barcode ? <span className="num rounded-full bg-white px-2.5 py-1 text-ink-dim ring-1 ring-black/[.06]">{item.barcode}</span> : null}
                {item.liveCode ? <span className="rounded-full bg-white px-2.5 py-1 text-ink-dim ring-1 ring-black/[.06]">Live {item.liveCode}</span> : null}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {product ? (
              <Link href={`/app/products/labels?item=${item.id}`} className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12" />
                </svg>
                Label print
              </Link>
            ) : null}
            <DetailActions item={row} businessType={shop.businessType} categories={categories.map((c) => c.name)} library={buildOptionLibrary(rows, sets)} listHref={listHref} showCost={showCost} />
          </div>
        </div>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {product ? (
          <Tile icon="package" tint="bg-amber-50" label="လက်ကျန်" value={fmtQty(left)} unit={item.unit}>
            {stockBreakdown(left, item.unit, d.units) ? (
              <span className="num mb-0.5 block w-full font-semibold text-pink-950">= {stockBreakdown(left, item.unit, d.units)}</span>
            ) : null}
            {showCost ? "တန်ဖိုး" : "ရောင်းဈေး တန်ဖိုး"} <span className="num mx-1 font-semibold text-pink-950">{m.fmt(left * (showCost ? item.cost : item.price))}</span> {m.unit}
            {d.daysOfStock !== null ? (
              <span className="mt-0.5 block w-full">
                ဒီနှုန်းနဲ့ <span className="num font-semibold text-pink-950">~{d.daysOfStock}</span> ရက် ခံမယ်
              </span>
            ) : null}
          </Tile>
        ) : (
          <Tile icon="alarm" tint="bg-amber-50" label="ကြာချိန်" value={item.durationMin ? String(item.durationMin) : "—"} unit="မိနစ်">
            {item.commissionPct !== null ? (
              <>
                Commission <span className="num mx-1 font-semibold text-pink-950">{item.commissionPct}%</span>
              </>
            ) : null}
          </Tile>
        )}
        <Tile icon="money-bag" tint="bg-pink-50" label="ရောင်းဈေး" value={m.fmt(item.price)} unit={m.unit}>
          {showCost ? (
            <span className={profitEach < 0 ? "font-semibold text-red-700" : ""}>
              {profitEach < 0 ? "အရှုံး" : "အမြတ်"} <span className="num mx-1 font-semibold">{m.fmt(Math.abs(profitEach))}</span>· <span className="num">{margin}%</span>
            </span>
          ) : item.wholesalePrice ? (
            <>
              လက်ကား <span className="num mx-1 font-semibold text-pink-950">{m.fmt(item.wholesalePrice)}</span> {m.unit}
            </>
          ) : null}
        </Tile>
        <Tile icon="cart" tint="bg-sky-50" label={`ရောင်းရ · ${period}`} value={fmtQty(totals.qty)} unit={item.unit} delta={change(totals.qty, previous.qty)}>
          <span className="num mr-1 font-semibold text-pink-950">{m.fmt(totals.revenue)}</span> {m.unit}
        </Tile>
        {showCost ? (
          <Tile icon="chart-up" tint="bg-emerald-50" label={`အမြတ် · ${period}`} value={m.fmt(totals.profit)} unit={m.unit} delta={change(totals.profit, previous.profit)}>
            စုစုပေါင်း ရောင်းပြီး <span className="num mx-1 font-semibold text-pink-950">{fmtQty(d.lifetimeQty)}</span> {item.unit}
          </Tile>
        ) : (
          <Tile icon="trophy" tint="bg-emerald-50" label="စုစုပေါင်း ရောင်းပြီး" value={fmtQty(d.lifetimeQty)} unit={item.unit}>
            စတင်ကတည်းက
          </Tile>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px]">အရောင်း</h2>
        <DateRangePicker value={range} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="ရောင်းရ အရေအတွက်" icon="bar-chart" hint={period} className="lg:col-span-2">
          <SoldColumns buckets={d.buckets} unit={item.unit} granularity={d.granularity} />
        </Card>

        <Card title="အချက်အလက်" icon="clipboard">
          <dl className="divide-y divide-black/[.05] text-[14px]">
            {[
              ...facts(item, showCost, m),
              ...(errs
                ? ([
                    [
                      "Error (ပျက်စီး/ချို့ယွင်း)",
                      <Link key="err" href={`/app/products/errors?item=${item.id}`} className="-my-2 inline-flex min-h-11 items-center gap-1 font-semibold text-pink-700 underline">
                        {errs.units ? <span className="num text-red-700">{errs.units} {item.unit}</span> : "မရှိ"} · မှတ်မယ် →
                      </Link>,
                    ],
                  ] as [string, ReactNode][])
                : []),
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-ink-dim">{k}</dt>
                <dd className="min-w-0 truncate text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card
          title="ဈေးနှုန်း မှတ်တမ်း"
          icon="chart-up"
        >
          {prices.length ? (
            <ol className="-my-1 divide-y divide-black/[.05]">
              {prices.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-semibold leading-[1.5]">
                      {p.field === "cost" ? "ဝယ်ရင်း" : "ရောင်းဈေး"}
                      {p.variantId || p.unitId ? <span className="font-normal text-ink-dim"> · {p.label.split(" · ").slice(1).join(" · ")}</span> : null}
                    </span>
                    <span className="num block text-[12px] leading-[1.5] text-ink-dim">
                      {p.at.toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", year: "numeric" })}
                      {p.by ? ` · ${p.by}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="num block text-[14px]">
                      <span className="text-ink-dim line-through">{m.fmt(p.before)}</span> → <span className="font-bold">{m.fmt(p.after)}</span>
                    </span>
                    <span className={`num block text-[12px] font-semibold ${p.after > p.before ? "text-red-700" : "text-emerald-700"}`}>
                      {p.after > p.before ? "▲ +" : "▼ −"}
                      {m.fmt(Math.abs(p.after - p.before))}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-3 text-[13.5px] leading-[1.6] text-ink-dim">ဈေး မပြောင်းရသေးပါ။ ပြောင်းရင် ဒီမှာ ရက်စွဲ၊ အရင်ဈေး → ဈေးအသစ် နဲ့ မှတ်ထားမယ်။</p>
          )}
          {product ? (
            <a href={`/app/products/prices?q=${encodeURIComponent(item.name)}`} className="mt-2 inline-flex h-11 items-center rounded-full px-1 text-[13.5px] font-semibold text-pink-700">
              ဈေးနှုန်း ပြင်မယ် →
            </a>
          ) : null}
        </Card>

        {d.units.length ? (
          <Card title="ယူနစ်ကြီးများ" icon="package" hint={`stock ကို ${item.unit} နဲ့ မှတ်တယ်`} className="lg:col-span-2">
            <div className="-mx-5 overflow-x-auto sm:-mx-6">
              <table className="w-full min-w-[560px] text-left text-[14px]">
                <thead className="whitespace-nowrap border-y border-black/[.06] bg-[#faf8f9] text-[12.5px] text-ink-dim">
                  <tr>
                    <th scope="col" className="py-2.5 pl-5 pr-3 font-semibold sm:pl-6">
                      ယူနစ်
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      ပါဝင်မှု
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      ရောင်းဈေး
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      တစ်{item.unit}
                    </th>
                    {showCost ? (
                      <th scope="col" className="px-3 py-2.5 pr-5 text-right font-semibold sm:pr-6">
                        အမြတ်
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[.05]">
                  <tr className="bg-[#fcfafb]">
                    <td className="py-3 pl-5 pr-3 font-semibold sm:pl-6">
                      {item.unit} <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-[11.5px] text-ink-dim ring-1 ring-black/[.06]">အခြေခံ</span>
                    </td>
                    <td className="num px-3 py-3 text-right text-ink-dim">1</td>
                    <td className="num px-3 py-3 text-right font-semibold">{m.fmt(item.price)}</td>
                    <td className="num px-3 py-3 text-right text-ink-dim">{m.fmt(item.price)}</td>
                    {showCost ? <td className="num px-3 py-3 pr-5 text-right text-emerald-700 sm:pr-6">{m.fmt(item.price - item.cost)}</td> : null}
                  </tr>
                  {d.units.map((u) => {
                    const profit = u.price - item.cost * u.factor;
                    return (
                      <tr key={u.id}>
                        <td className="py-3 pl-5 pr-3 sm:pl-6">
                          <span className="font-semibold">{u.name}</span>
                          {u.barcode ? <span className="num ml-2 text-[12px] text-ink-dim">{u.barcode}</span> : null}
                        </td>
                        <td className="num whitespace-nowrap px-3 py-3 text-right text-ink-dim">
                          {u.factor} {item.unit}
                        </td>
                        <td className="num whitespace-nowrap px-3 py-3 text-right font-semibold">{m.fmt(u.price)}</td>
                        <td className="num whitespace-nowrap px-3 py-3 text-right text-ink-dim">{m.fmt(Math.round(u.price / u.factor))}</td>
                        {showCost ? (
                          <td className={`num whitespace-nowrap px-3 py-3 pr-5 text-right sm:pr-6 ${profit < 0 ? "font-semibold text-red-700" : "text-emerald-700"}`}>
                            {m.fmt(profit)}
                            {u.price ? <span className="ml-1 text-[12px]">· {Math.round((profit / u.price) * 100)}%</span> : null}
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}

        {variants.length ? (
          <Card title="Variant များ" icon="sparkles" hint={`${item.options.map((o) => o.name).join(" × ")} · ${variants.length} မျိုး`} className="lg:col-span-2">
            <div className="-mx-5 overflow-x-auto sm:-mx-6">
              <table className="w-full min-w-[520px] text-left text-[14px]">
                <thead className="border-y border-black/[.06] bg-[#faf8f9] text-[12.5px] text-ink-dim">
                  <tr>
                    <th scope="col" className="w-12 py-2.5 pl-5 pr-1 text-right font-semibold sm:pl-6">
                      #
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      Variant
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      ဈေး
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      လက်ကျန်
                    </th>
                    <th scope="col" className="px-3 py-2.5 pr-5 text-right font-semibold sm:pr-6">
                      ရောင်းရ ({period})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[.05]">
                  {variants.map((v, i) => {
                    const s = v.stock <= 0 ? "out" : v.stock <= item.lowStockAt ? "low" : "in";
                    return (
                      <tr key={v.id}>
                        <td className="num py-3 pl-5 pr-1 text-right text-[13px] text-ink-dim sm:pl-6">{i + 1}</td>
                        <td className="px-3 py-3">
                          <span className="font-semibold">{v.values.join(" / ")}</span>
                          {v.barcode ? <span className="num ml-2 text-[12px] text-ink-dim">{v.barcode}</span> : null}
                        </td>
                        <td className="num whitespace-nowrap px-3 py-3 text-right font-semibold">{m.fmt(v.price ?? item.price)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          <span className="inline-flex items-center gap-2">
                            <span className="num font-bold">{v.stock}</span>
                            <StockChip state={s} />
                          </span>
                        </td>
                        <td className="num whitespace-nowrap px-3 py-3 pr-5 text-right text-ink-dim sm:pr-6">{v.sold}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}

        <Card title="နောက်ဆုံး ရောင်းခဲ့တာ" icon="memo" className={variants.length || d.units.length ? "" : sent ? "lg:col-span-2" : "lg:col-span-3"}>
          {d.recent.length ? (
            <ul className="divide-y divide-black/[.05]">
              {d.recent.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{r.customer ?? "လမ်းသွား ဖောက်သည်"}</span>
                    <span className="block truncate text-[12px] text-ink-dim">
                      {ago(r.minutesAgo)}
                      {r.name !== item.name ? ` · ${r.name.replace(`${item.name} · `, "")}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="num block text-[14px] font-bold">{m.fmt(r.qty * r.price)}</span>
                    <span className="num text-[12px] text-ink-dim">
                      {r.qty} {r.unitName ?? item.unit} × {m.fmt(r.price)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid place-items-center gap-2 py-8 text-center">
              <Icon3D name="cart" size={56} />
              <p className="text-[14px] text-ink-dim">မရောင်းရသေးပါ</p>
            </div>
          )}
        </Card>

        {sent ? (
          <Card
            title="ပို့ဆောင်မှု"
            icon="truck"
            hint={sent.total ? `${sent.total} ကြိမ်${sent.open ? ` · ပို့ဆဲ ${sent.open}` : ""}` : undefined}
            className={variants.length || d.units.length ? "lg:col-span-3" : ""}
            action={
              sent.total ? (
                <Link href={`/app/deliveries?tab=all&q=${encodeURIComponent(item.name)}`} className="-my-2 inline-flex min-h-11 items-center whitespace-nowrap text-[13.5px] font-semibold text-pink-700 underline">
                  အားလုံး ကြည့်မယ်
                </Link>
              ) : null
            }
          >
            {sent.rows.length ? (
              <ul className="divide-y divide-black/[.05]">
                {sent.rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold">{r.name}</span>
                      <span className="block truncate text-[12px] text-ink-dim">
                        {ago(r.minutesAgo)}
                        {r.courier ? ` · ${r.courier}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="num block text-[14px] font-bold">
                        {r.qty} {item.unit}
                      </span>
                      <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold ${SEND[r.status].tone}`}>
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d={SEND[r.status].icon} />
                        </svg>
                        {SEND[r.status].label}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="grid place-items-center gap-2 py-8 text-center">
                <Icon3D name="truck" size={56} />
                <p className="text-[14px] text-ink-dim">ဒီပစ္စည်းကို မပို့ရသေးပါ</p>
              </div>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}

const SEND: Record<DeliveryStatus, { label: string; tone: string; icon: string }> = {
  pending: { label: "ပို့ရန်", tone: "text-amber-800", icon: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8" },
  sent: { label: "လမ်းမှာ", tone: "text-sky-800", icon: "M3 7h11v9H3zM14 10h4l3 3v3h-7" },
  delivered: { label: "ရောက်ပြီ", tone: "text-emerald-800", icon: "M5 12.5l4.5 4.5L19 7.5" },
  returned: { label: "ပြန်လာ", tone: "text-red-700", icon: "M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3" },
  cancelled: { label: "ပယ်ဖျက်", tone: "text-ink-dim", icon: "M6 6l12 12M18 6L6 18" },
};

function facts(item: Awaited<ReturnType<typeof getItemDetail>> extends infer T ? (T extends { item: infer I } ? I : never) : never, showCost: boolean, m: Money): [string, ReactNode][] {
  const f: [string, ReactNode][] = [];
  if (showCost) f.push(["ဝယ်ရင်းဈေး", <span key="c" className="num">{m.amt(item.cost)}</span>]);
  if (item.kind === "product") {
    f.push(["ယူနစ်", item.unit]);
    if (item.wholesalePrice) f.push(["လက်ကားဈေး", <span key="w" className="num">{m.amt(item.wholesalePrice)}</span>]);
    f.push(["သတိပေးမယ့် အရေအတွက်", <span key="l" className="num">{item.lowStockAt}</span>]);
    if (item.expiresOn) f.push(["သက်တမ်းကုန်ရက်", <span key="e" className="num">{fmtYmd(item.expiresOn, true)}</span>]);
    if (item.barcode) f.push(["Barcode", <span key="b" className="num">{item.barcode}</span>]);
    if (item.liveCode) f.push(["Live code", item.liveCode]);
  } else {
    if (item.durationMin) f.push(["ကြာချိန်", <span key="d" className="num">{item.durationMin} မိနစ်</span>]);
    if (item.commissionPct !== null) f.push(["Commission", <span key="m" className="num">{item.commissionPct}% · {m.amt(Math.round((item.price * item.commissionPct) / 100))}</span>]);
  }
  f.push(["ထည့်ခဲ့တဲ့ရက်", <span key="cr" className="num">{fmtYmd(item.createdAt.toISOString().slice(0, 10), true)}</span>]);
  return f;
}

/** Counts (stock, units sold) — not money. */
const fmtQty = (n: number) => new Intl.NumberFormat("en-US").format(n);

function ago(min: number) {
  if (min < 1) return "အခုလေးတင်";
  if (min < 60) return `${min} မိနစ်က`;
  if (min < 1440) return `${Math.floor(min / 60)} နာရီက`;
  return `${Math.floor(min / 1440)} ရက်က`;
}

function StockChip({ state }: { state: "in" | "low" | "out" }) {
  const look = { in: ["bg-emerald-50 text-emerald-700", "bg-emerald-500", "လက်ကျန်ရှိ"], low: ["bg-amber-50 text-amber-800", "bg-amber-500", "နည်းနေ"], out: ["bg-red-50 text-red-700", "bg-red-500", "ကုန်ပြီ"] }[state];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${look[0]}`}>
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${look[1]}`} />
      {look[2]}
    </span>
  );
}

function Tile({ icon, tint, label, value, unit, delta, children }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; delta?: number | null; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
          <Icon3D name={icon} size={32} />
        </span>
        {delta !== undefined && delta !== null ? (
          <span
            title="အရင် ကာလနဲ့ ယှဉ်ရင်"
            className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-semibold ${delta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={delta >= 0 ? "M7 14l5-5 5 5" : "M7 10l5 5 5-5"} />
            </svg>
            <span className="num">{Math.abs(delta)}%</span>
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[13px] leading-normal text-ink-dim">{label}</p>
      <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1">
        <span className="num text-[22px] font-bold leading-tight sm:text-[26px]">{value}</span>
        <span className="text-[12.5px] text-ink-dim">{unit}</span>
      </p>
      {children ? <p className="mt-auto flex flex-wrap items-center pt-2 text-[12.5px] text-ink-dim">{children}</p> : null}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-5 sm:space-y-6">
      <div>
        <Skeleton className="h-5 w-32" />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Skeleton className="h-[72px] w-[72px] rounded-2xl" />
            <div className="space-y-2">
              <Skeleton className="h-7 w-56" />
              <Skeleton className="h-6 w-40 rounded-full" />
            </div>
          </div>
          <Skeleton className="h-11 w-64 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[172px] rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-[54px] w-full max-w-[600px] rounded-2xl" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[380px] rounded-3xl lg:col-span-2" />
        <Skeleton className="h-[380px] rounded-3xl" />
      </div>
    </div>
  );
}
