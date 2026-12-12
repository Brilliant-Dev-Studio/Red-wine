"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useMoney } from "@/app/_components/money";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Spinner } from "@/app/_components/ui/spinner";
import { sendTransfer } from "../actions";
import { Svg } from "../bits";

export type Code = [code: string, key: string, factor: number];
type Row = {
  key: string;
  itemId: string;
  variantId: string | null;
  name: string;
  variant: string | null;
  category: string | null;
  unit: string;
  units: { name: string; factor: number }[];
  stock: number;
  cost: number;
  imageUrl: string | null;
};
type Target = { id: string; name: string; main: boolean };
/** A line being sent: how many of which unit (factor 1 = base unit). */
type Line = { key: string; qty: string; factor: number };

const LIST = 60; // rows shown in the picker before "search to see more"
const toInt = (s: string) => {
  const t = s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/[,\s]/g, "");
  return /^\d+$/.test(t) ? Number(t) : NaN;
};
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function SendForm({ from, targets, initialTo, rows, codes, showCost }: { from: string; targets: Target[]; initialTo: string | null; rows: Row[]; codes: Code[]; showCost: boolean }) {
  const m = useMoney();
  const router = useRouter();
  const [to, setTo] = useState<string | null>(initialTo);
  const [q, setQ] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const byKey = useMemo(() => new Map(rows.map((r) => [r.key, r])), [rows]);
  const byCode = useMemo(() => new Map(codes.map(([c, k, f]) => [c, { key: k, factor: f }])), [codes]);
  const inCart = new Set(lines.map((l) => l.key));

  const shown = useMemo(() => {
    const n = norm(q);
    const list = n ? rows.filter((r) => norm(`${r.name} ${r.variant ?? ""} ${r.category ?? ""}`).includes(n)) : rows;
    // In stock first, then by name.
    return [...list].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.name.localeCompare(b.name));
  }, [q, rows]);

  const add = (key: string, factor = 1) => {
    setError(null);
    setLines((ls) => {
      const at = ls.findIndex((l) => l.key === key);
      if (at < 0) return [...ls, { key, qty: "1", factor }];
      // Scanning again adds one more of that unit.
      const cur = ls[at];
      const n = toInt(cur.qty);
      return ls.map((l, i) => (i === at ? { ...l, factor: cur.factor === factor ? cur.factor : factor, qty: String((Number.isNaN(n) || cur.factor !== factor ? 0 : n) + 1) } : l));
    });
    const r = byKey.get(key);
    if (r) setFlash(`${r.name}${r.variant ? ` (${r.variant})` : ""} ထည့်ပြီး`);
  };

  const onSearchEnter = () => {
    const hit = byCode.get(q.trim());
    if (hit && byKey.has(hit.key)) {
      add(hit.key, hit.factor);
      setQ("");
      return;
    }
    if (shown.length === 1 && shown[0].stock > 0) {
      add(shown[0].key);
      setQ("");
    }
  };

  const checked = lines.map((l) => {
    const r = byKey.get(l.key)!;
    const n = toInt(l.qty);
    const base = Number.isNaN(n) ? NaN : n * l.factor;
    const problem = Number.isNaN(base) || base < 1 ? "အရေအတွက် ထည့်ပါ" : base > r.stock ? `လက်ကျန် ${r.stock} ${r.unit} ပဲ ရှိ` : null;
    return { l, r, base, problem };
  });
  const totalBase = checked.reduce((t, c) => t + (Number.isNaN(c.base) ? 0 : c.base), 0);
  const totalCost = checked.reduce((t, c) => t + (Number.isNaN(c.base) ? 0 : c.base * c.r.cost), 0);
  const target = targets.find((t) => t.id === to);
  const ready = !!target && checked.length > 0 && checked.every((c) => !c.problem);

  const submit = async () => {
    if (!ready || pending) return;
    setPending(true);
    setError(null);
    const res = await sendTransfer({ toShopId: target!.id, note, lines: checked.map((c) => ({ itemId: c.r.itemId, variantId: c.r.variantId, qty: c.base })) });
    if (res.ok) {
      router.push(`/app/transfers/${res.id}`);
      return;
    }
    setError(res.error);
    setPending(false);
  };

  return (
    <div className="space-y-4 pb-28 lg:pb-0">
      <div className="flex items-center gap-2">
        <Link href="/app/transfers" aria-label="နောက်သို့" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-dim ring-1 ring-black/[.06] hover:bg-white">
          <Svg d="M15 6l-6 6 6 6" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-[22px] leading-[1.5] sm:text-[24px]">ပစ္စည်း ပို့မယ်</h1>
          <p className="truncate text-[13px] leading-[1.6] text-ink-dim">{from} ကနေ ပို့မယ်။ ပို့လိုက်တာနဲ့ ဒီဆိုင် လက်ကျန်က နုတ်မယ်။</p>
        </div>
      </div>

      {/* 1. where to */}
      <section aria-labelledby="to-h" className="rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5">
        <h2 id="to-h" className="text-[15px] font-semibold leading-normal">
          ၁။ ဘယ်ဆိုင်ကို ပို့မလဲ
        </h2>
        <div role="radiogroup" aria-labelledby="to-h" className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {targets.map((t) => {
            const on = t.id === to;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setTo(t.id)}
                className={`flex min-h-12 items-center gap-3 rounded-2xl px-4 py-2 text-left ring-1 transition-colors ${on ? "bg-pink-50 ring-2 ring-pink-500" : "ring-black/10 hover:bg-[#f6f4f5]"}`}
              >
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ring-2 ${on ? "ring-pink-600" : "ring-black/20"}`}>{on ? <span className="h-2.5 w-2.5 rounded-full bg-pink-600" /> : null}</span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{t.name}</span>
                <span className="shrink-0 whitespace-nowrap text-[12px] font-semibold text-ink-dim">{t.main ? "ပင်မ" : "ဆိုင်ခွဲ"}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* 2. pick items */}
        <section aria-labelledby="pick-h" className="rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5">
          <h2 id="pick-h" className="text-[15px] font-semibold leading-normal">
            ၂။ ပစ္စည်း ရွေးပါ
          </h2>
          <label className="relative mt-3 block">
            <span className="sr-only">ပစ္စည်း ရှာမယ် ဒါမှမဟုတ် barcode</span>
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-dim">
              <Svg d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-3.5-3.5" />
            </span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onSearchEnter();
                }
              }}
              placeholder="နာမည် ရှာ / barcode scan"
              autoComplete="off"
              enterKeyHint="search"
              className="h-12 w-full rounded-2xl bg-[#f6f4f5] pl-11 pr-4 text-[16px] outline-none ring-pink-400 focus:bg-white focus:ring-2"
            />
          </label>
          <p aria-live="polite" className="mt-1 min-h-5 text-[12.5px] leading-normal text-emerald-700">
            {flash}
          </p>
          <ul className="mt-1 max-h-[28rem] divide-y divide-black/[.05] overflow-y-auto overscroll-contain md:max-h-[34rem]">
            {shown.slice(0, LIST).map((r) => {
              const has = inCart.has(r.key);
              const out = r.stock <= 0;
              return (
                <li key={r.key} className="flex items-center gap-3 py-2">
                  <ItemThumb src={r.imageUrl} name={r.name} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium leading-normal">
                      {r.name}
                      {r.variant ? <span className="text-ink-dim"> · {r.variant}</span> : null}
                    </span>
                    <span className={`num block text-[12.5px] leading-normal ${out ? "text-red-700" : "text-ink-dim"}`}>{out ? "လက်ကျန် မရှိ" : `လက်ကျန် ${r.stock} ${r.unit}`}</span>
                  </span>
                  <button
                    type="button"
                    disabled={out}
                    onClick={() => add(r.key)}
                    aria-label={`${r.name}${r.variant ? ` ${r.variant}` : ""} ${has ? "နောက်တစ်ခု ထပ်ထည့်" : "ထည့်"}`}
                    className={`inline-flex h-11 shrink-0 items-center gap-1 rounded-full px-3.5 text-[13.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${has ? "bg-pink-600 text-white" : "text-pink-700 ring-1 ring-pink-200 hover:bg-pink-50"}`}
                  >
                    <Svg d={has ? "M5 12.5l4.5 4.5L19 7.5" : "M12 5v14M5 12h14"} className="h-4 w-4" />
                    {has ? "ထည့်ပြီး" : "ထည့်"}
                  </button>
                </li>
              );
            })}
          </ul>
          {shown.length > LIST ? <p className="pt-2 text-center text-[12.5px] text-ink-dim">နောက်ထပ် {shown.length - LIST} မျိုး ရှိသေး — ရှာကြည့်ပါ</p> : null}
          {!shown.length ? <p className="py-8 text-center text-[13.5px] text-ink-dim">{rows.length ? "ရှာတာ မတွေ့ပါ" : "ပစ္စည်း မရှိသေးပါ"}</p> : null}
        </section>

        {/* 3. what goes */}
        <section aria-labelledby="cart-h" className="rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5 md:sticky md:top-24">
          <h2 id="cart-h" className="flex items-center justify-between gap-2 text-[15px] font-semibold leading-normal">
            ၃။ ပို့မယ့် ပစ္စည်း
            {lines.length ? <span className="num text-[13px] font-semibold text-ink-dim">{lines.length} မျိုး</span> : null}
          </h2>
          {checked.length ? (
            <ul className="mt-3 space-y-2">
              {checked.map(({ l, r, base, problem }) => (
                <li key={l.key} className={`rounded-2xl p-3 ring-1 ${problem && l.qty ? "bg-red-50/50 ring-red-200" : "bg-[#faf8f9] ring-black/[.05]"}`}>
                  <div className="flex items-start gap-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold leading-normal">{r.name}</span>
                      <span className="num block text-[12.5px] leading-normal text-ink-dim">
                        {r.variant ? `${r.variant} · ` : ""}လက်ကျန် {r.stock} {r.unit}
                      </span>
                    </span>
                    <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label={`${r.name} ဖယ်မယ်`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-dim hover:bg-white hover:text-red-700">
                      <Svg d="M6 6l12 12M18 6L6 18" />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="min-w-0 flex-1">
                      <span className="sr-only">{r.name} အရေအတွက်</span>
                      <input
                        value={l.qty}
                        onChange={(e) => setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, qty: e.target.value } : x)))}
                        inputMode="numeric"
                        autoComplete="off"
                        className="num h-11 w-full rounded-xl bg-white px-3 text-[16px] font-semibold ring-1 ring-black/10 focus:outline-none focus:ring-2 focus:ring-pink-400"
                      />
                    </label>
                    {r.units.length ? (
                      <label>
                        <span className="sr-only">ယူနစ်</span>
                        <select
                          value={l.factor}
                          onChange={(e) => setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, factor: Number(e.target.value) } : x)))}
                          className="h-11 rounded-xl bg-white px-3 text-[16px] ring-1 ring-black/10 focus:outline-none focus:ring-2 focus:ring-pink-400"
                        >
                          <option value={1}>{r.unit}</option>
                          {r.units.map((u) => (
                            <option key={u.name} value={u.factor}>
                              {u.name} ({u.factor} {r.unit})
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <span className="whitespace-nowrap px-1 text-[14px] text-ink-dim">{r.unit}</span>
                    )}
                  </div>
                  <p className={`num mt-1.5 text-[12.5px] leading-normal ${problem && l.qty ? "font-semibold text-red-700" : "text-ink-dim"}`}>
                    {problem && l.qty ? problem : `${l.factor > 1 && !Number.isNaN(base) ? `= ${base} ${r.unit}` : ""}${showCost && !Number.isNaN(base) ? `${l.factor > 1 ? " · " : ""}${m.fmt(base * r.cost)}` : ""}`}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-2xl bg-[#faf8f9] px-4 py-8 text-center text-[13.5px] leading-relaxed text-ink-dim">ဘယ်ဘက်က ပစ္စည်းတွေကို “ထည့်” နှိပ်ပါ။ Barcode scanner နဲ့လည်း ဖတ်လို့ရပါတယ်။</p>
          )}

          <label className="mt-4 block">
            <span className="text-[13px] font-semibold text-ink-dim">မှတ်ချက် (မထည့်လည်း ရ)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder="ဥပမာ — ကိုအောင် ကားနဲ့ ယူသွားမယ်"
              className="mt-1 w-full resize-none rounded-xl bg-[#f6f4f5] px-3 py-2.5 text-[16px] leading-normal outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
            />
          </label>

          {/* summary + send (sticks to the bottom on phones) */}
          <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t max-md:border-black/[.06] max-md:bg-white/95 max-md:px-4 max-md:py-3 max-md:backdrop-blur md:mt-4">
            <p className="num mb-2 flex flex-wrap items-center justify-between gap-x-3 text-[13.5px] leading-normal text-ink-dim">
              <span>
                {lines.length} မျိုး · {totalBase} ခု
              </span>
              {showCost ? <span className="font-semibold text-pink-950">ဝယ်ဈေး {m.fmt(totalCost)}</span> : null}
            </p>
            {error ? (
              <p role="alert" className="mb-2 rounded-xl bg-red-50 px-3 py-2 text-[13.5px] font-semibold leading-normal text-red-700">
                {error}
              </p>
            ) : null}
            <button
              type="button"
              onClick={submit}
              disabled={!ready || pending}
              aria-busy={pending}
              className="btn-primary inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? <Spinner /> : <Svg d="M4 12h14M13 7l5 5-5 5" />}
              <span className="truncate">{pending ? "ပို့နေပါတယ်…" : target ? `${target.name} ကို ပို့မယ်` : "ဆိုင် ရွေးပါ"}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
