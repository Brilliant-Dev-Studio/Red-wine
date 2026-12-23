"use client";
import { useState, useTransition } from "react";
import { MoneyText, useMoney } from "@/app/_components/money";
import { Spinner } from "@/app/_components/ui/spinner";
import type { PaymentMethod } from "@/lib/db/schema";
import type { Perms } from "@/lib/permissions";
import { type Choice, methodLabels } from "@/lib/operations";
import { Picker } from "../../../_operations/forms";
import { saveOrder } from "./actions";

type Row = Omit<Choice, "barcode"> & { id: string | null; qty: number };
type Props = {
  id: string;
  version: string;
  locked: boolean;
  perms: Perms;
  initial: Row[];
  total: number;
  extras: number;
  discount: number;
  method: PaymentMethod;
  customerId: string | null;
  note: string;
  methods: PaymentMethod[];
  customers: { id: string; name: string; phone: string | null }[];
  choices: Choice[];
};
const field =
  "mt-1 block min-h-12 w-full min-w-0 rounded-xl border border-black/10 bg-white px-3 py-2 text-base leading-loose disabled:opacity-70";
const card = "min-w-0 space-y-4 rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-6";
export function Editor(props: Props) {
  const { perms: p, locked, extras, version } = props;
  const m = useMoney();
  const [rows, setRows] = useState(() => props.initial.map((r) => ({ ...r, key: r.id! })));
  const [discount, setDiscount] = useState(props.discount);
  const [method, setMethod] = useState(props.method);
  const [customerId, setCustomer] = useState(props.customerId);
  const [note, setNote] = useState(props.note);
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const subtotal = rows.reduce((n, r) => n + r.qty * r.price, 0);
  const total = locked ? props.total : subtotal - discount + extras;
  const delta = total - props.total;
  const invalid = !locked && (!rows.length || total <= 0 || discount > subtotal);
  function patch(key: string, values: Partial<Pick<Row, "price" | "qty">>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...values } : r)));
  }
  return (
    <form
      className="text-sm font-medium leading-loose"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || invalid) return;
        if (
          (delta || method !== props.method) &&
          !window.confirm(`${methodLabels[method]} · ${m.amt(total)}\nငွေစာရင်းကို ပြင်ပါမယ်။ ငွေလွှဲခြင်း၊ ပြန်အမ်းခြင်းကို သီးခြားလုပ်ပြီးပြီလား။`)
        )
          return;
        setError("");
        start(async () => {
          const changes = locked
            ? undefined
            : {
                lines: rows.map(({ id, itemId, variantId, qty, price }) => ({ id, itemId, variantId, qty, price })),
                discount,
                method,
                customerId,
              };
          const message = await saveOrder(props.id, { version, note, changes });
          setError(message);
        });
      }}
    >
      <fieldset
        disabled={busy}
        className={locked ? "max-w-xl" : "grid min-w-0 items-start gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"}
      >
        {!locked && (
          <div className={card}>
            <h2 className="text-lg font-bold">ပစ္စည်းစာရင်း</h2>
            {rows.map((r) => (
              <div key={r.key} className="space-y-2 border-t border-black/5 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <strong className="min-w-0 break-words">
                    {r.name} · {r.unit}
                  </strong>
                  {p.editItems && (
                    <button
                      type="button"
                      className="min-h-11 min-w-11 text-pink-700"
                      aria-label={r.name + " ဖယ်မယ်"}
                      onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
                    >
                      ဖယ်မယ်
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-[2fr_3fr] gap-3">
                  <label className="min-w-0">
                    အရေအတွက်
                    <input
                      className={field}
                      type="number"
                      min={1}
                      max={100000}
                      required
                      inputMode="numeric"
                      disabled={!p.editQty}
                      value={r.qty || ""}
                      onChange={(e) => patch(r.key, { qty: Number(e.target.value) })}
                    />
                  </label>
                  <label className="min-w-0">
                    တစ်ခုဈေး ({m.unit})
                    <MoneyText
                      className={field}
                      disabled={!p.editPrice}
                      value={r.price}
                      onValue={(price) => patch(r.key, { price })}
                    />
                  </label>
                </div>
                <p className="num text-right">{m.amt(r.qty * r.price)}</p>
              </div>
            ))}
            {p.editItems && (
              <details className="border-t border-black/5 pt-2">
                <summary className="min-h-11 cursor-pointer py-2 font-semibold text-pink-700">ပစ္စည်း ထည့်မယ်</summary>
                <Picker
                  choices={props.choices}
                  onPick={(c) => setRows([...rows, { ...c, id: null, key: crypto.randomUUID(), qty: 1 }])}
                />
              </details>
            )}
          </div>
        )}
        <div className={card}>
          {!locked && (
            <>
              {p.editCustomer && (
                <label className="block">
                  ဖောက်သည်
                  <select className={field} value={customerId ?? ""} onChange={(e) => setCustomer(e.target.value || null)}>
                    <option value="">ဧည့်သည်</option>
                    {props.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.phone}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block">
                ငွေပေးနည်း
                <select
                  className={field}
                  disabled={!p.editPayment}
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                >
                  {[...new Set([...props.methods, props.method])].map((v) => (
                    <option key={v} value={v}>
                      {methodLabels[v]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                လျှော့ဈေး ({m.unit})
                <MoneyText className={field} disabled={!p.editDiscount} value={discount} onValue={setDiscount} />
              </label>
            </>
          )}
          {p.editNote && (
            <label className="block">
              မှတ်ချက်
              <textarea className={field} maxLength={300} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          )}
          {!locked && (
            <div className="space-y-2 border-t border-black/5 pt-4">
              {!!extras && <p>အပိုကျသင့်ငွေ · {m.amt(extras)}</p>}
              <p className="text-ink-dim">မူလစုစုပေါင်း · {m.amt(props.total)}</p>
              <p className="text-lg font-bold leading-loose">စုစုပေါင်း · {m.amt(total)}</p>
              {invalid ? (
                <p role="alert">ပစ္စည်းနဲ့ လျှော့ဈေး ပြန်စစ်ပါ။ စုစုပေါင်း သုညထက် များရပါမယ်။</p>
              ) : (
                !!delta && (
                  <p className="rounded-xl bg-pink-50 p-3 text-pink-700">
                    {delta > 0 ? "ထပ်ကောက်ရန်" : "ပြန်အမ်းရန်"} · {m.amt(Math.abs(delta))}
                  </p>
                )
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-pink-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={invalid || busy}
            className="btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-semibold disabled:opacity-50"
          >
            {busy && <Spinner />}
            {busy ? "သိမ်းနေပါတယ်…" : "ပြင်ဆင်ချက် သိမ်းမယ်"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
