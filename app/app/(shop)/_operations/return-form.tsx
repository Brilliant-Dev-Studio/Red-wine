"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useMoney } from "@/app/_components/money";
import { MethodMark, methodLabel } from "@/app/_components/payment-method";
import { Spinner } from "@/app/_components/ui/spinner";
import type { PaymentMethod } from "@/lib/db/schema";
import { refundable, type Bill, type Choice, type ReturnSelection } from "@/lib/operations";
import { submitEntry } from "./actions";

const card = "min-w-0 space-y-4 rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-6";
const btn =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-pink-50 px-3 text-sm font-semibold text-pink-700 hover:bg-pink-100 disabled:opacity-40";
const field = "block min-h-12 w-full min-w-0 rounded-xl border border-black/10 bg-white px-3 py-2 text-base leading-loose";
const title = "text-lg font-bold leading-loose";
function Quantity({ name, value, max, set }: { name: string; value: number; max: number; set: (n: number) => void }) {
  return (
    <div className="inline-flex items-center gap-1">
      <button type="button" aria-label={name + " လျှော့ရန်"} className={btn} disabled={value <= 1} onClick={() => set(value - 1)}>
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        className="min-h-11 w-20 rounded-xl border border-black/10 text-center text-base"
        aria-label={name + " အရေအတွက်"}
        value={value || ""}
        min={1}
        max={max}
        required
        onChange={(e) => set(Math.min(max, Math.max(0, Math.trunc(Number(e.target.value)))))}
      />
      <button type="button" aria-label={name + " တိုးရန်"} className={btn} disabled={value >= max} onClick={() => set(value + 1)}>
        +
      </button>
    </div>
  );
}

type Props = {
  shopId: string;
  version: string;
  bill: Bill;
  choices: Choice[];
  methods: PaymentMethod[];
  original?: PaymentMethod;
};
type Selected = Choice & { qty: number };
const keyOf = (c: Choice) => c.itemId + "/" + (c.variantId ?? "");
export function ReturnForm({ shopId, bill, choices, methods, original, version }: Props) {
  const { amt } = useMoney();
  const router = useRouter();
  const [selected, setSelected] = useState<ReturnSelection[]>([]);
  const [swap, setSwap] = useState(false);
  const [basket, setBasket] = useState<Selected[]>([]);
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState(original && methods.includes(original) ? original : methods[0]);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const request = useRef("");
  const locked = useRef(false);
  const eligible = bill.lines.filter((l) => l.itemId && l.qty > l.previous);
  const returns = selected.map((r) => ({
    ...r,
    line: bill.lines.find((l) => l.id === r.lineId)!,
    refund: refundable(bill.lines, bill.discount, r.lineId, r.previous, r.qty),
  }));
  const gross = returns.reduce((n, r) => n + r.line.price * r.qty, 0);
  const refund = returns.reduce((n, r) => n + r.refund, 0);
  const replacements = swap ? basket : [];
  const amount = replacements.reduce((n, c) => n + c.price * c.qty, 0);
  const difference = refund - amount;
  const label = difference > 0 ? "ပြန်အမ်းရန်" : difference < 0 ? "ထပ်လက်ခံရန်" : "ငွေကွာဟချက် မရှိ";
  const matches = choices
    .filter((c) => [c.name, c.barcode].some((v) => v?.toLowerCase().includes(query.trim().toLowerCase())))
    .slice(0, 12);
  const valid =
    selected.length > 0 &&
    selected.every((r) => r.qty > 0) &&
    (!swap || (basket.length > 0 && basket.every((c) => c.qty > 0))) &&
    reason &&
    (reason !== "အခြား" || note.trim());
  const all = eligible.map((l) => ({
    lineId: l.id,
    previous: l.previous,
    qty: l.qty - l.previous,
    restock: selected.find((r) => r.lineId === l.id)?.restock ?? true,
  }));
  function patch(id: string, values: Partial<Pick<ReturnSelection, "qty" | "restock">>) {
    setSelected((rows) => rows.map((r) => (r.lineId === id ? { ...r, ...values } : r)));
  }
  function save() {
    if (!valid || !review || locked.current) return;
    locked.current = true;
    request.current ||= crypto.randomUUID();
    setError("");
    start(async () => {
      try {
        const result = await submitEntry({
          id: request.current,
          shopId,
          method,
          note: [reason, note.trim()].filter(Boolean).join(" · "),
          op: {
            kind: "refund",
            saleId: bill.id,
            version,
            returns: selected,
            replacements: replacements.map(({ itemId, variantId, price, qty }) => ({ itemId, variantId, price, qty })),
            difference,
          },
        });
        if (result) {
          setError(result);
          setReview(false);
          return;
        }
        router.replace("/app/returns?receipt=" + bill.id + "&saved=" + request.current);
      } catch {
        setError("လိုင်းပြတ်သွားပါတယ်။ ထပ်မသိမ်းမီ မှတ်တမ်း ပြန်စစ်ပါ။");
      } finally {
        locked.current = false;
      }
    });
  }
  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <fieldset disabled={pending || review} hidden={review} className="min-w-0 space-y-5 text-sm leading-loose">
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={title}>၁ · ပြန်အပ်ပစ္စည်း</h2>
            <button className={btn} onClick={() => setSelected(selected.length ? [] : all)}>
              {selected.length ? "ရွေးထားတာ ဖယ်မယ်" : "အားလုံး ပြန်အပ်မယ်"}
            </button>
          </div>
          {bill.lines.map((l) => {
            const r = selected.find((x) => x.lineId === l.id);
            const left = l.qty - l.previous;
            return (
              <div
                key={l.id}
                className={`rounded-2xl border p-3 sm:p-4 ${r ? "border-pink-300 bg-pink-50" : "border-black/[.08]"}`}
              >
                <label className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input
                    className="mt-1 h-5 w-5 shrink-0 accent-pink-600"
                    type="checkbox"
                    checked={!!r}
                    disabled={!l.itemId || left <= 0}
                    onChange={() =>
                      setSelected(
                        r
                          ? selected.filter((x) => x !== r)
                          : [...selected, { lineId: l.id, previous: l.previous, qty: 1, restock: true }],
                      )
                    }
                  />
                  <span className="min-w-0">
                    <strong>{l.name}</strong>
                    <span className="block text-ink-dim">
                      {amt(l.price)} × {l.qty} {l.unitName} ·{" "}
                      {!l.itemId ? "ပြန်အပ်၍ မရပါ" : left <= 0 ? "အကုန် ပြန်အပ်ပြီး" : l.previous + " ခု ပြန်အပ်ပြီး"}
                    </span>
                  </span>
                </label>
                {r && (
                  <div className="mt-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Quantity name={l.name} value={r.qty} max={left} set={(qty) => patch(l.id, { qty })} />
                      <strong>{amt(refundable(bill.lines, bill.discount, l.id, l.previous, r.qty))}</strong>
                    </div>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        className="h-5 w-5 shrink-0 accent-pink-600"
                        checked={r.restock}
                        onChange={(e) => patch(l.id, { restock: e.target.checked })}
                      />
                      ကုန်လက်ကျန်ထဲ ပြန်ထည့်မယ်
                    </label>
                    {!r.restock && <p className="text-pink-700">ပျက်စီးပစ္စည်းအဖြစ် မှတ်ပြီး Stock ပြန်မတိုးပါ။</p>}
                  </div>
                )}
              </div>
            );
          })}
        </section>
        <section className={card}>
          <h2 className={title}>၂ · ဖြေရှင်းမည့်နည်း</h2>
          <div className="grid grid-cols-2 gap-2">
            {["ငွေပြန်အမ်းမယ်", "ပစ္စည်းလဲမယ်"].map((v, i) => (
              <button
                key={v}
                aria-pressed={swap === !!i}
                className={`min-h-12 rounded-xl px-2 py-2 font-semibold ${swap === !!i ? "bg-[#141012] text-white" : "bg-[#f6f4f5]"}`}
                onClick={() => setSwap(!!i)}
              >
                {v}
              </button>
            ))}
          </div>
          {swap && (
            <>
              <input
                type="search"
                aria-label="လဲယူမည့်ပစ္စည်း ရှာရန်"
                placeholder="ပစ္စည်းအမည် / Barcode"
                className={field}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="max-h-56 divide-y divide-black/5 overflow-y-auto overscroll-contain">
                {!matches.length && <p>ပစ္စည်း မတွေ့ပါ။</p>}
                {matches.map((c) => (
                  <button
                    key={keyOf(c)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left hover:bg-pink-50 disabled:opacity-50"
                    disabled={basket.some((b) => keyOf(b) === keyOf(c))}
                    onClick={() => {
                      setBasket([...basket, { ...c, qty: 1 }]);
                      setQuery("");
                    }}
                  >
                    <span>
                      {c.name}
                      <span className="block text-ink-dim">
                        {amt(c.price)} · လက်ကျန် {c.stock} {c.unit}
                      </span>
                    </span>
                    <span className="text-xl text-pink-700">+</span>
                  </button>
                ))}
              </div>
              {basket.map((c) => (
                <div key={keyOf(c)} className="space-y-2 rounded-xl bg-[#f6f4f5] p-3">
                  <strong>
                    {c.name} · {amt(c.price * c.qty)}
                  </strong>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Quantity
                      name={"လဲယူ " + c.name}
                      value={c.qty}
                      max={100000}
                      set={(qty) => setBasket(basket.map((b) => (b === c ? { ...b, qty } : b)))}
                    />
                    <button className={btn} onClick={() => setBasket(basket.filter((b) => b !== c))}>
                      ဖယ်မယ်
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      </fieldset>
      {review && (
        <section className={card}>
          <h2 className={title}>အတည်မပြုမီ ပြန်စစ်ပါ</h2>
          {returns.map((r) => (
            <p key={r.lineId}>
              ပြန်အပ် · {r.line.name} × {r.qty} · {amt(r.refund)}
              <span className="block text-sm leading-loose text-ink-dim">
                {r.restock ? "Stock ပြန်ထည့်မယ်" : "ပျက်စီး · Stock မထည့်ပါ"}
              </span>
            </p>
          ))}
          {replacements.map((c) => (
            <p key={keyOf(c)}>
              လဲယူ · {c.name} × {c.qty} · {amt(c.price * c.qty)}
            </p>
          ))}
          <p>
            {reason} {note}
          </p>
          <button disabled={pending} className={btn} onClick={() => setReview(false)}>
            ← ပြန်ပြင်မယ်
          </button>
        </section>
      )}
      <fieldset disabled={pending} className={card + " text-sm leading-loose"}>
        <h2 className={title}>၃ · ငွေရှင်းစာရင်း</h2>
        {[
          ["ပစ္စည်းတန်ဖိုး", amt(gross)],
          ["အချိုးကျ လျှော့ဈေး", amt(gross - refund)],
          ["ပြန်အပ်တန်ဖိုး", amt(refund)],
          ["လဲယူတန်ဖိုး", amt(amount)],
        ].map(([k, v]) => (
          <div key={k} className="flex flex-wrap justify-between gap-2">
            <span className="text-ink-dim">{k}</span>
            <strong>{v}</strong>
          </div>
        ))}
        <div className="rounded-2xl bg-pink-50 p-4 text-pink-700" aria-live="polite">
          <p>{selected.length ? label : "ပြန်အမ်းရန်"}</p>
          <strong className="num text-2xl leading-loose">{amt(Math.abs(difference))}</strong>
        </div>
        {review ? (
          <>
            {" "}
            {!!difference && (
              <p>
                {methodLabel(method)} · {label}
              </p>
            )}{" "}
          </>
        ) : (
          <>
            {!!difference && (
              <div className="grid grid-cols-2 gap-2">
                {methods.map((id) => (
                  <button
                    key={id}
                    aria-pressed={method === id}
                    className={`flex min-h-12 flex-wrap items-center justify-center gap-2 rounded-xl border px-1 py-2 font-semibold ${id === method ? "border-pink-500 bg-pink-50 text-pink-700" : "border-black/10"}`}
                    onClick={() => setMethod(id)}
                  >
                    <MethodMark id={id} size={22} />
                    {methodLabel(id)}
                  </button>
                ))}
              </div>
            )}
            <label className="block">
              အကြောင်းရင်း
              <select className={field} value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="">ရွေးပါ</option>
                {["ပစ္စည်းမှား", "အရည်အသွေး မပြည့်မီ", "ပျက်စီးနေ", "အရွယ်အစား မကိုက်", "စိတ်ပြောင်း", "အခြား"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="block">
              မှတ်ချက် {reason === "အခြား" ? "(လိုအပ်သည်)" : ""}
              <textarea className={field} value={note} maxLength={240} rows={2} onChange={(e) => setNote(e.target.value)} />
            </label>
          </>
        )}
        <p className="text-ink-dim">အပိုကြေး မပါဝင်ပါ။ ငွေလွှဲခြင်းနဲ့ ငွေပြန်အမ်းခြင်းကို သီးခြားလုပ်ပါ။</p>
        {error && (
          <p role="alert" className="text-pink-700">
            {error}
          </p>
        )}
        <button
          className="btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-3 py-2 font-semibold disabled:opacity-50"
          disabled={!valid || pending}
          aria-busy={pending}
          onClick={() => {
            if (review) save();
            else {
              setReview(true);
              setError("");
              window.scrollTo({ top: 0 });
            }
          }}
        >
          {pending && <Spinner />}
          {pending ? "သိမ်းနေပါတယ်…" : review ? "အတည်ပြုပြီး သိမ်းမယ်" : "စာရင်း ပြန်စစ်မယ်"}
        </button>
      </fieldset>
    </div>
  );
}
