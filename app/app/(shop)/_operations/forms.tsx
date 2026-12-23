"use client";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MoneyText, useMoney } from "@/app/_components/money";
import { Spinner } from "@/app/_components/ui/spinner";
import { categories, methodLabels, refundable, type Choice, type FormSpec, type Operation } from "@/lib/operations";
import { submitEntry } from "./actions";

const field =
  "mt-1 block min-h-12 w-full min-w-0 rounded-xl border border-black/10 bg-white px-3 py-2 text-base font-normal leading-loose focus:outline-pink-500";
const secondary = "min-h-11 rounded-xl bg-pink-50 px-4 py-2 text-sm font-semibold text-pink-700 hover:bg-pink-100";
const labels = {
  supplier: "ကုန်ပေးသွင်းသူ သိမ်းမယ်",
  purchase: "အဝယ်သိမ်းပြီး ကုန်ထည့်မယ်",
  settlement: "ငွေပေးချေမှု မှတ်မယ်",
  refund: "ပြန်အပ်မှု အတည်ပြုမယ်",
  expense: "အသုံးစရိတ် သိမ်းမယ်",
  open: "ငွေစာရင်း ဖွင့်မယ်",
  close: "ငွေစာရင်း ပိတ်မယ်",
};
export function Picker({ choices, onPick }: { choices: Choice[]; onPick: (item: Choice) => void }) {
  const [q, set] = useState("");
  const matches = choices
    .filter((c) => [c.name, c.barcode].some((v) => v?.toLowerCase().includes(q.trim().toLowerCase())))
    .slice(0, 20);
  return (
    <div>
      <label>
        ပစ္စည်း ရွေးရန်
        <input
          type="search"
          placeholder="ပစ္စည်းအမည် သို့မဟုတ် Barcode"
          className={field}
          value={q}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (matches.length === 1) {
                onPick(matches[0]);
                set("");
              }
            }
          }}
        />
      </label>
      <div className="mt-2 max-h-44 divide-y divide-black/5 overflow-y-auto rounded-xl bg-[#faf8f6]">
        {matches.map((c) => (
          <button
            key={c.variantId ?? c.itemId}
            type="button"
            onClick={() => {
              onPick(c);
              set("");
            }}
            className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-pink-50"
          >
            <span>
              {c.name} · {c.unit}
            </span>
            <span className="text-xl text-pink-700">+</span>
          </button>
        ))}
        {!matches.length && <p className="p-3">ပစ္စည်း မတွေ့ပါ။</p>}
      </div>
    </div>
  );
}
export function EntryForm({ shopId, methods, spec }: { shopId: string; methods: string[]; spec: FormSpec }) {
  const m = useMoney();
  const router = useRouter();
  const [rows, setRows] = useState<(Choice & { qty: number; cost: number })[]>([]);
  const [amount, setAmount] = useState(0);
  const [exchange, setExchange] = useState<Choice | null>(null);
  const [swap, setSwap] = useState(false);
  const [line, setLine] = useState("");
  const [qty, setQty] = useState(1);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const requestId = useRef("");
  const locked = useRef(false);
  const total = rows.reduce((n, r) => n + r.qty * r.cost, 0);
  const selected = spec.kind === "refund" ? spec.bill.lines.find((l) => l.id === line) : undefined;
  const diff =
    spec.kind === "refund" && selected && Number.isSafeInteger(qty) && qty >= 1 && qty <= selected.qty - selected.previous
      ? refundable(spec.bill.lines, spec.bill.discount, line, selected.previous, qty) - (exchange?.price ?? 0) * qty
      : 0;
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (locked.current) return;
    const form = e.currentTarget;
    const values = new FormData(form);
    const get = (s: string) => String(values.get(s) ?? "").trim();
    let op: Operation;
    switch (spec.kind) {
      case "supplier":
        op = { kind: "supplier", supplierId: spec.vendor?.id, name: get("name"), phone: get("phone"), address: get("address") };
        break;
      case "purchase":
        if (!rows.length || amount > total) return setError("အဝယ်ပစ္စည်းနှင့် ပေးငွေ စစ်ပါ။");
        op = {
          kind: "purchase",
          supplierId: get("vendor"),
          reference: get("reference"),
          dueOn: get("date"),
          paid: amount,
          lines: rows,
        };
        break;
      case "expense":
        op = { kind: "expense", category: get("category"), amount };
        break;
      case "settlement":
        op = { kind: "settlement", invoiceId: spec.invoiceId, amount };
        break;
      case "open":
        op = { kind: "open", opening: amount };
        break;
      case "close":
        op = { kind: "close", shiftId: spec.shiftId, expected: spec.expected, counted: amount };
        break;
      case "refund":
        if (!selected || (swap && !exchange)) return setError("ပစ္စည်း ရွေးပါ။");
        op = { kind: "refund", saleId: spec.bill.id, lineId: line, previous: selected.previous, qty, exchange, difference: diff };
        break;
    }
    if (
      (op.kind === "refund" || op.kind === "close") &&
      !window.confirm(labels[op.kind] + " • " + m.amt(op.kind === "refund" ? diff : amount) + " ?")
    )
      return;
    locked.current = true;
    setStatus("");
    setError("");
    requestId.current ||= crypto.randomUUID();
    start(async () => {
      try {
        const problem = await submitEntry({
          shopId,
          id: requestId.current,
          method: get("method") || "cash",
          note: get("note"),
          op,
        });
        if (problem) {
          setError(problem);
          router.refresh();
          return;
        }
        requestId.current = "";
        if (op.kind !== "supplier" || !op.supplierId) form.reset();
        setAmount(0);
        setRows([]);
        setQty(1);
        setLine("");
        setSwap(false);
        setExchange(null);
        setStatus("သိမ်းပြီးပါပြီ။");
      } catch {
        setError("လိုင်းပြတ်သွားပါတယ်။ ထပ်မသိမ်းမီ စာရင်းကို စစ်ပါ။");
      } finally {
        locked.current = false;
      }
    });
  }
  return (
    <form onSubmit={save} onChange={() => setStatus("")} className="min-w-0 text-sm leading-loose">
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        {spec.kind === "supplier" && (
          <>
            <label>
              အမည်
              <input className={field} name="name" required maxLength={100} defaultValue={spec.vendor?.name} />
            </label>
            <label>
              ဖုန်း
              <input type="tel" className={field} name="phone" maxLength={40} defaultValue={spec.vendor?.phone} />
            </label>
            <label>
              လိပ်စာ
              <input className={field} name="address" maxLength={200} defaultValue={spec.vendor?.address} />
            </label>
          </>
        )}
        {spec.kind === "purchase" && (
          <>
            <label>
              ကုန်ပေးသွင်းသူ
              <select required className={field} name="vendor" defaultValue={spec.selected}>
                <option value="">ရွေးပါ</option>
                {spec.vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              အဝယ်ဘောင်ချာအမှတ်
              <input className={field} name="reference" maxLength={80} />
            </label>
            <Picker
              choices={spec.choices}
              onPick={(item) =>
                setRows((prev) =>
                  prev.some((r) => r.itemId === item.itemId && r.variantId === item.variantId)
                    ? prev.map((r) => (r.itemId === item.itemId && r.variantId === item.variantId ? { ...r, qty: r.qty + 1 } : r))
                    : [...prev, { ...item, qty: 1, cost: 0 }]
                )
              }
            />
            {rows.map((r, i) => (
              <div key={r.variantId ?? r.itemId} className="rounded-2xl border border-black/10 p-3">
                <div className="flex items-center justify-between gap-2">
                  <strong>{r.name}</strong>
                  <button type="button" className={secondary} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                    ဖယ်
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    အရေအတွက် ({r.unit})
                    <input
                      type="number"
                      min={1}
                      max={10000000}
                      required
                      className={field}
                      value={r.qty || ""}
                      onChange={(e) => setRows(rows.map((a, j) => (i === j ? { ...a, qty: Number(e.target.value) } : a)))}
                    />
                  </label>
                  <label>
                    တစ်ခုဝယ်ဈေး
                    <MoneyText
                      className={field}
                      required
                      blankZero
                      value={r.cost}
                      onValue={(cost) => setRows(rows.map((a, j) => (i === j ? { ...a, cost } : a)))}
                    />
                  </label>
                </div>
                <p className="mt-2 text-right font-bold">{m.amt(r.qty * r.cost)}</p>
              </div>
            ))}
            <p className="text-ink-dim">ဝယ်ဈေးအသစ်ကို ပစ္စည်း၏ အရင်းဈေးအဖြစ် အမျိုးကွဲအားလုံးတွင် သုံးပါမည်။</p>
            <strong>စုစုပေါင်း {m.amt(total)}</strong>
            <label>
              ယခုပေးငွေ
              <MoneyText className={field} value={amount} onValue={setAmount} max={2000000000} />
            </label>
            <button type="button" className={secondary} onClick={() => setAmount(total)}>
              အပြည့်ပေးမယ်
            </button>
            <strong>ပေးရန်ကျန် {m.amt(total - amount)}</strong>
            {amount < total && (
              <label>
                ပေးရမည့်ရက်
                <input type="date" name="date" className={field} />
              </label>
            )}
          </>
        )}
        {spec.kind === "refund" && (
          <>
            <label>
              ပြန်အပ်မည့် ပစ္စည်း
              <select
                required
                className={field}
                value={line}
                onChange={(e) => {
                  setLine(e.target.value);
                  setQty(1);
                }}
              >
                <option value="">ရွေးပါ</option>
                {spec.bill.lines.map((l) => (
                  <option key={l.id} value={l.id} disabled={!l.itemId || l.qty <= l.previous}>
                    {l.name} · {l.qty - l.previous} {l.unitName} ကျန်
                  </option>
                ))}
              </select>
            </label>
            {selected && (
              <>
                <label>
                  အရေအတွက်
                  <input
                    required
                    className={field}
                    type="number"
                    min={1}
                    max={selected.qty - selected.previous}
                    value={qty || ""}
                    onChange={(e) => setQty(Number(e.target.value))}
                  />
                </label>
                <label className="flex min-h-11 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={swap}
                    onChange={(e) => {
                      setSwap(e.target.checked);
                      setExchange(null);
                    }}
                  />
                  ပစ္စည်းလဲမယ်
                </label>
                {swap && (
                  <>
                    <Picker choices={spec.choices} onPick={setExchange} />
                    {exchange && (
                      <strong>
                        {exchange.name} · {qty} {exchange.unit} × {m.amt(exchange.price)}
                      </strong>
                    )}
                  </>
                )}
                <strong className="rounded-xl bg-pink-50 p-4 text-base text-pink-800">
                  {diff < 0 ? "ထပ်လက်ခံရန်" : "ပြန်အမ်းရန်"} {m.amt(Math.abs(diff))}
                </strong>
                <p>
                  လျှော့ဈေးကို အချိုးကျနုတ်ထားပြီး အပိုကြေး မပါပါ။ ပြန်အပ်ပစ္စည်းကို ကုန်လက်ကျန်သို့ ပြန်ထည့်ပါမည်။ ငွေလွှဲမှုကို
                  သီးခြားဆောင်ရွက်ပါ။
                </p>
              </>
            )}
          </>
        )}
        {spec.kind === "expense" && (
          <label>
            အမျိုးအစား
            <select className={field} name="category">
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
        {["expense", "settlement", "open", "close"].includes(spec.kind) && (
          <label>
            {spec.kind === "open" ? "အဖွင့် အမ်းငွေ" : spec.kind === "close" ? "လက်တွေ့ရှိငွေ" : "ငွေပမာဏ"} ({m.unit})
            <MoneyText className={field} value={amount} max={2000000000} onValue={setAmount} />
          </label>
        )}
        {spec.kind === "settlement" && (
          <button type="button" className={secondary} onClick={() => setAmount(spec.left)}>
            အပြည့်ဆပ်မယ် · {m.amt(spec.left)}
          </button>
        )}
        {spec.kind === "close" && (
          <strong>
            {amount < spec.expected ? "လိုငွေ" : "ပိုငွေ"} {m.amt(Math.abs(amount - spec.expected))}
          </strong>
        )}
        {["expense", "purchase", "settlement", "refund"].includes(spec.kind) && (
          <label>
            ငွေပေးချေမှု
            <select className={field} name="method">
              {methods.map((c) => (
                <option key={c} value={c}>
                  {methodLabels[c]}
                </option>
              ))}
            </select>
          </label>
        )}
        {spec.kind !== "supplier" && spec.kind !== "open" && (
          <label>
            မှတ်ချက်
            <input
              name="note"
              className={field}
              maxLength={300}
              required={spec.kind === "refund"}
              placeholder={spec.kind === "refund" ? "ပြန်အပ်ရသည့် အကြောင်းရင်း" : ""}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {status && (
          <p role="status" className="text-emerald-700">
            {status}
          </p>
        )}
        <button
          className="btn-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-3 py-2"
          aria-busy={pending}
          disabled={pending}
        >
          {pending && <Spinner />}
          {labels[spec.kind]}
        </button>
      </fieldset>
    </form>
  );
}

export function RefreshDrawer() {
  const router = useRouter();
  const [pending,start] = useTransition();
  return <button type="button" className={secondary+" mt-4 inline-flex items-center gap-2"} disabled={pending} aria-busy={pending} onClick={()=>start(()=>router.refresh())}>{pending&&<Spinner/>}စာရင်း ပြန်စစ်မယ်</button>;
}
