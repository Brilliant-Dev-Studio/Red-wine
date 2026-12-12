"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { Card } from "@/app/_components/ui/card";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Spinner } from "@/app/_components/ui/spinner";
import type { DateRange } from "@/lib/date-range";
import type { ErrorReason } from "@/lib/db/schema";
import type { ProductErrors } from "@/lib/errors-data";
import { useMoney } from "@/app/_components/money";
import { adjustStock } from "../../inventory/actions";
import { REASONS } from "../../inventory/reasons";

export type PickItem = { id: string; name: string; imageUrl: string | null; unit: string; stock: number; variants: { id: string; label: string; stock: number }[] };

/** What each error type means, shown under its button. */
const HINT: Record<ErrorReason, string> = {
  damage: "ကွဲ၊ ပြို၊ ရေစို — ဆိုင်ထဲမှာ ပျက်သွားတာ",
  defect: "ပါလာကတည်းက အမှား — ကုမ္ပဏီ/ဆိုင်ရှင်ဆီ ပြန်ပြောရမယ့်ဟာ",
  expired: "သက်တမ်း ကုန်သွားလို့ မရောင်းရတော့တာ",
};
const ERROR_TYPES = ["damage", "defect", "expired"] as const satisfies readonly ErrorReason[];

const toNum = (s: string) => Number(s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/\D/g, "")) || 0;

/** Counts — not money. */
const fmtQty = (n: number) => new Intl.NumberFormat("en-US").format(n);

function ago(min: number) {
  if (min < 1) return "အခုလေးတင်";
  if (min < 60) return `${min} မိနစ်က`;
  if (min < 1440) return `${Math.floor(min / 60)} နာရီက`;
  return `${Math.floor(min / 1440)} ရက်က`;
}

function Svg({ d, className = "h-4 w-4" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function ReasonChip({ reason }: { reason: ErrorReason }) {
  const r = REASONS[reason];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold ${r.tone}`}>
      <Svg d={r.icon} className="h-3.5 w-3.5" />
      {r.label}
    </span>
  );
}

export function ErrorsView({ data, range, period, items, showCost, openFor }: { data: ProductErrors; range: DateRange; period: string; items: PickItem[]; showCost: boolean; openFor: string | null }) {
  const m = useMoney();
  const router = useRouter();
  const [sheet, setSheet] = useState<{ itemId: string | null } | null>(openFor ? { itemId: openFor } : null);
  const [toast, setToast] = useState<string | null>(null);
  const delta = data.previousLoss ? Math.round(((data.loss - data.previousLoss) / data.previousLoss) * 100) : null;
  const maxUnits = Math.max(1, ...data.byReason.map((r) => r.units));
  const top = data.byItem[0];

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const close = () => {
    setSheet(null);
    if (openFor) router.replace("/app/products/errors", { scroll: false });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">Error ပစ္စည်း</h1>
          <p className="text-[13.5px] leading-[1.6] text-ink-dim">ပျက်စီး၊ ချို့ယွင်း၊ သက်တမ်းကုန်လို့ stock ထဲက နုတ်ရတဲ့ ပစ္စည်း</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <DateRangePicker value={range} />
          <button type="button" onClick={() => setSheet({ itemId: null })} className="btn-primary inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold max-sm:w-full">
            <span aria-hidden className="text-[20px] leading-none">
              +
            </span>
            Error မှတ်မယ်
          </button>
        </div>
      </div>

      {/* headline numbers */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Tile icon="warning" tint="bg-red-50" label={`Error · ${period}`} value={fmtQty(data.units)} unit={`ခု · ${data.records} ကြိမ်`} />
        {showCost ? (
          <Tile icon="money-bag" tint="bg-amber-50" label="ဆုံးရှုံးငွေ (ဝယ်ရင်း)" value={m.fmt(data.loss)} unit={m.unit} delta={delta} />
        ) : (
          <Tile icon="package" tint="bg-amber-50" label="ပစ္စည်း အမျိုး" value={String(data.byItem.length)} unit="မျိုး" />
        )}
        <Tile icon="trophy" tint="bg-pink-50" label="အများဆုံး" value={top ? top.name : "—"} unit={top ? `${top.units} ${top.unit}` : ""} wide />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="အမျိုးအစားအလိုက်" icon="bar-chart" hint={period}>
          <ul className="space-y-3.5">
            {data.byReason.map((r) => (
              <li key={r.reason}>
                <div className="flex items-center justify-between gap-3">
                  <ReasonChip reason={r.reason} />
                  <span className="num text-[14px]">
                    <span className="font-bold">{r.units}</span> <span className="text-ink-dim">ခု</span>
                    {showCost && r.loss ? <span className="text-ink-dim"> · {m.amt(r.loss)}</span> : null}
                  </span>
                </div>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#f4f1f2]">
                  <span className="block h-full rounded-full bg-red-400" style={{ width: `${r.units ? Math.max(3, (r.units / maxUnits) * 100) : 0}%` }} />
                </span>
                <p className="mt-1 text-[12px] leading-[1.6] text-ink-dim">{HINT[r.reason]}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Error အများဆုံး ပစ္စည်း" icon="warning" hint={period}>
          {data.byItem.length ? (
            <ol className="space-y-1">
              {data.byItem.map((it, i) => (
                <li key={it.itemId}>
                  <Link href={`/app/products/${it.itemId}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-[#f6f4f5]">
                    <span className="relative shrink-0">
                      <ItemThumb src={it.imageUrl} name={it.name} size={44} className="rounded-2xl ring-1 ring-black/[.05]" />
                      <span className="num absolute -left-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-white text-[11px] font-bold text-ink-dim shadow-sm ring-1 ring-black/10">{i + 1}</span>
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold leading-[1.6]">{it.name}</span>
                    <span className="shrink-0 text-right">
                      <span className="num block text-[14px] font-bold text-red-700">
                        −{it.units} <span className="text-[12px] font-semibold text-ink-dim">{it.unit}</span>
                      </span>
                      {showCost && it.loss ? <span className="num block text-[12px] text-ink-dim">{m.amt(it.loss)}</span> : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <Empty text="ဒီကာလ Error မရှိပါ — ကောင်းတယ်!" />
          )}
        </Card>

        <Card title="မှတ်တမ်း" icon="clipboard" hint={data.records > data.recent.length ? `နောက်ဆုံး ${data.recent.length} ခု` : undefined} className="md:col-span-2">
          {data.recent.length ? (
            <div className="@container">
              <ul className="grid gap-x-6 @[640px]:grid-cols-2">
                {data.recent.map((r) => (
                  <li key={r.id} className="border-b border-black/[.06]">
                    <Link href={`/app/products/${r.itemId}`} className="-mx-2 flex items-start gap-3 rounded-2xl px-2 py-3 hover:bg-[#f6f4f5]">
                      <ItemThumb src={r.imageUrl} name={r.name} size={44} className="rounded-2xl ring-1 ring-black/[.05]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold leading-[1.6]">
                          {r.name}
                          {r.variant ? <span className="font-normal text-ink-dim"> · {r.variant}</span> : null}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <ReasonChip reason={r.reason} />
                          <span className="text-[12px] text-ink-dim">{ago(r.minutesAgo)}</span>
                        </span>
                        {r.note ? <span className="mt-1 block break-words text-[13px] leading-[1.6] text-ink-dim">“{r.note}”</span> : null}
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="num block text-[15px] font-bold text-red-700">
                          −{r.qty} <span className="text-[12px] font-semibold text-ink-dim">{r.unit}</span>
                        </span>
                        {showCost && r.loss ? <span className="num block text-[12px] text-ink-dim">{m.amt(r.loss)}</span> : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Empty text="ဒီကာလ Error မှတ်ထားတာ မရှိပါ" />
          )}
        </Card>
      </div>

      {sheet ? (
        <RecordSheet
          items={items}
          initialItem={sheet.itemId}
          onClose={close}
          onSaved={(msg) => {
            close();
            setToast(msg);
          }}
        />
      ) : null}

      {toast ? (
        <div role="status" className="fade-in fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] mx-auto w-fit max-w-[90vw] rounded-full bg-[#141012] px-5 py-3 text-[14px] font-semibold text-white shadow-lg">
          {toast}
        </div>
      ) : null}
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
          // More loss is bad: up is red here.
          <span className={`num whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-semibold ${delta > 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`} title="အရင် ကာလနဲ့ ယှဉ်ရင်">
            {delta > 0 ? "↑" : "↓"} {Math.abs(delta)}%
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

function Empty({ text }: { text: string }) {
  return (
    <div className="grid place-items-center gap-2 py-8 text-center">
      <Icon3D name="check" size={56} />
      <p className="text-[14px] leading-[1.6] text-ink-dim">{text}</p>
    </div>
  );
}

/* ---------- record an error ---------- */

function RecordSheet({ items, initialItem, onClose, onSaved }: { items: PickItem[]; initialItem: string | null; onClose: () => void; onSaved: (msg: string) => void }) {
  const [itemId, setItemId] = useState<string | null>(initialItem);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState<ErrorReason>("damage");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const item = items.find((i) => i.id === itemId) ?? null;
  const variant = item?.variants.find((v) => v.id === variantId) ?? null;
  const left = item ? (item.variants.length ? (variant?.stock ?? null) : item.stock) : null;
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (t ? items.filter((i) => i.name.toLowerCase().includes(t)) : items).slice(0, 8);
  }, [q, items]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!item) return setError("ပစ္စည်း ရွေးပါ။");
    if (item.variants.length && !variant) return setError("ဘယ် variant လဲ ရွေးပါ။");
    if (left !== null && qty > left) return setError(`လက်ကျန် ${left} ${item.unit} ပဲ ရှိပါတယ်။`);
    setError(null);
    start(async () => {
      const res = await adjustStock({ itemId: item.id, variantId: variant?.id ?? null, mode: "out", qty, reason, note, unitCost: null });
      if (!res.ok) return setError(res.error);
      onSaved(`${REASONS[reason].label} ${qty} ${item.unit} မှတ်ပြီး — လက်ကျန် ${res.after}`);
    });
  }

  const field = "h-12 w-full rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400";
  const label = "mb-1.5 block text-[13.5px] font-semibold";
  const step = "grid h-12 w-12 place-items-center rounded-xl text-[22px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] disabled:opacity-40";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Error မှတ်မယ်">
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <form onSubmit={submit} className="rise-in relative flex max-h-[94svh] w-full flex-col rounded-t-[28px] bg-white sm:max-w-[520px] sm:rounded-[28px]">
        <div className="flex items-center gap-2 border-b border-black/[.06] px-5 py-3">
          <h2 className="min-w-0 flex-1 text-[17px] leading-[1.6]">Error မှတ်မယ်</h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f6f4f5]">
            <Svg d="M6 6l12 12M18 6L6 18" className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* 1. which product */}
          <fieldset>
            <legend className={label}>ဘယ်ပစ္စည်းလဲ</legend>
            {item ? (
              <div className="flex items-center gap-3 rounded-2xl bg-[#faf7f8] p-2.5 ring-1 ring-black/[.05]">
                <ItemThumb src={item.imageUrl} name={item.name} size={48} className="rounded-2xl" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold leading-[1.6]">{item.name}</span>
                  <span className="num block text-[12.5px] text-ink-dim">
                    လက်ကျန် {left ?? "—"} {item.unit}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setItemId(null);
                    setVariantId(null);
                  }}
                  className="h-11 whitespace-nowrap rounded-xl bg-white px-3.5 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
                >
                  ပြောင်းမယ်
                </button>
              </div>
            ) : (
              <div>
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoFocus autoComplete="off" placeholder="ပစ္စည်း ရှာမယ်…" aria-label="ပစ္စည်း ရှာမယ်" className={field} />
                <ul className="mt-2 max-h-[280px] overflow-y-auto rounded-2xl ring-1 ring-black/[.08]">
                  {hits.map((i) => (
                    <li key={i.id} className="border-b border-black/[.05] last:border-0">
                      <button
                        type="button"
                        onClick={() => {
                          setItemId(i.id);
                          setVariantId(i.variants.length === 1 ? i.variants[0].id : null);
                          setQty(1);
                        }}
                        className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-[#f6f4f5]"
                      >
                        <ItemThumb src={i.imageUrl} name={i.name} size={40} className="rounded-xl" />
                        <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">{i.name}</span>
                        <span className="num shrink-0 text-[12.5px] text-ink-dim">
                          {i.stock} {i.unit}
                        </span>
                      </button>
                    </li>
                  ))}
                  {!hits.length ? <li className="px-4 py-3 text-[14px] text-ink-dim">“{q.trim()}” မတွေ့ပါ</li> : null}
                </ul>
              </div>
            )}
          </fieldset>

          {item && item.variants.length > 1 ? (
            <fieldset>
              <legend className={label}>ဘယ် variant လဲ</legend>
              <div className="flex flex-wrap gap-2">
                {item.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={variantId === v.id}
                    onClick={() => setVariantId(v.id)}
                    className="h-11 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] aria-pressed:bg-[#141012] aria-pressed:text-white aria-pressed:ring-[#141012]"
                  >
                    {v.label} <span className="num font-normal opacity-70">({v.stock})</span>
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}

          {/* 2. what went wrong */}
          <fieldset>
            <legend className={label}>ဘာဖြစ်တာလဲ</legend>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Error အမျိုးအစား">
              {ERROR_TYPES.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={reason === k}
                  onClick={() => setReason(k)}
                  className="flex min-h-12 items-center gap-2 rounded-2xl px-3 py-2 text-left ring-1 ring-black/10 hover:bg-[#f6f4f5] aria-checked:bg-[#141012] aria-checked:text-white aria-checked:ring-[#141012] sm:flex-col sm:items-start sm:gap-1"
                >
                  <Svg d={REASONS[k].icon} className="h-5 w-5 shrink-0" />
                  <span className="text-[14px] font-semibold leading-[1.5]">{REASONS[k].label}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[12.5px] leading-[1.6] text-ink-dim">{HINT[reason]}</p>
          </fieldset>

          {/* 3. how many */}
          <fieldset>
            <legend className={label}>ဘယ်နှခု{item ? ` (${item.unit})` : ""}</legend>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))} disabled={qty <= 1} aria-label="တစ်ခု လျှော့မယ်" className={step}>
                −
              </button>
              <input
                value={qty}
                onChange={(e) => setQty(Math.max(1, Math.min(100_000, toNum(e.target.value))))}
                inputMode="numeric"
                aria-label="အရေအတွက်"
                className="num h-12 w-24 rounded-xl bg-[#f6f4f5] text-center text-[18px] font-bold outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
              />
              <button type="button" onClick={() => setQty((n) => n + 1)} disabled={left !== null && qty >= left} aria-label="တစ်ခု တိုးမယ်" className={step}>
                +
              </button>
            </div>
          </fieldset>

          <label className="block">
            <span className={label}>
              မှတ်ချက် <span className="font-normal text-ink-dim">(မထည့်လည်း ရ)</span>
            </span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={200} placeholder="ဥပမာ — ပို့တုန်း ကွဲ၊ Lot 24B ဘူးပေါက်" className="w-full resize-none rounded-xl bg-[#f6f4f5] px-3 py-2.5 text-[16px] leading-[1.6] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400" />
          </label>

          {error ? (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
              {error}
            </p>
          ) : null}
        </div>

        <div className="border-t border-black/[.06] px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <button type="submit" disabled={pending} aria-busy={pending} className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:opacity-80">
            {pending ? <Spinner className="h-5 w-5" /> : null}
            {pending ? "သိမ်းနေပါတယ်…" : `Stock ထဲက ${qty} ${item?.unit ?? "ခု"} နုတ်မယ်`}
          </button>
        </div>
      </form>
    </div>
  );
}
