"use client";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MoneyText, useMoney } from "@/app/_components/money";
import { Spinner } from "@/app/_components/ui/spinner";
import { MethodMark, methodLabel } from "@/app/_components/payment-method";
import type { PaymentMethod } from "@/lib/db/schema";
import { categories, type Choice, type FormSpec, type Operation } from "@/lib/operations";
import { submitEntry } from "./actions";

const field =
  "mt-1 block min-h-12 w-full min-w-0 rounded-xl border border-black/10 bg-white px-3 py-2 text-base font-normal leading-loose focus:outline-pink-500";
const secondary = "min-h-11 rounded-xl bg-pink-50 px-4 py-2 text-sm font-semibold text-pink-700 hover:bg-pink-100";
const labels = {
  supplier: "ကုန်ပေးသွင်းသူ သိမ်းမယ်",
  purchase: "အဝယ်သိမ်းပြီး ကုန်ထည့်မယ်",
  settlement: "ငွေပေးချေမှု မှတ်မယ်",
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
            <span className="min-w-0">
              <strong>{c.name}</strong>
              <span className="block text-xs leading-loose text-ink-dim">
                လက်ကျန် {c.stock} {c.unit}
              </span>
            </span>
            <span className="text-xl text-pink-700">+</span>
          </button>
        ))}
        {!matches.length && <p className="p-3">ပစ္စည်း မတွေ့ပါ။</p>}
      </div>
    </div>
  );
}
function DrawerAmount({ amount, setAmount, target }: { amount: number; setAmount: (n: number) => void; target?: number }) {
  const m = useMoney();
  const [entered, setEntered] = useState(false);
  const close = target !== undefined;
  const diff = amount - (target ?? 0);
  const notes = m.code === "MMK" ? [100, 200, 500, 1000, 5000, 10000] : m.notes;
  function update(value: number) {
    setAmount(value);
    setEntered(true);
  }
  return (
    <div className="space-y-3">
      <label className="block font-semibold">
        {close ? "လက်တွေ့ရှိငွေ" : "အဖွင့် အမ်းငွေ"} ({m.unit})
        <MoneyText
          className="num mt-2 block min-h-16 w-full min-w-0 rounded-2xl bg-[#f6f4f5] px-4 py-2 text-right text-2xl font-bold leading-loose ring-1 ring-black/[.06] focus:outline-pink-500"
          autoComplete="off"
          placeholder="0"
          value={amount}
          max={2000000000}
          onValue={update}
        />
      </label>
      <div className="flex items-center justify-between gap-2">
        <span className="text-ink-dim">နှိပ်တိုင်း ပေါင်းထည့်မယ်</span>
        <button
          type="button"
          className="min-h-11 min-w-11 font-semibold text-pink-700 disabled:opacity-50"
          disabled={!amount}
          onClick={() => {
            setAmount(0);
            setEntered(false);
          }}
        >
          ရှင်းမယ်
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {notes.map((note) => (
          <button
            type="button"
            key={note}
            className="num min-h-12 rounded-xl bg-pink-50 px-1 text-sm font-semibold text-pink-700 hover:bg-pink-100 disabled:opacity-50"
            disabled={amount + m.of(note) > 2000000000}
            onClick={() => update(amount + m.of(note))}
          >
            +{m.fmt(m.of(note))}
          </button>
        ))}
      </div>
      {close && (
        <div
          aria-live="polite"
          className={`rounded-2xl p-4 ${!entered ? "bg-[#f6f4f5]" : diff === 0 ? "bg-emerald-50 text-emerald-700" : diff < 0 ? "bg-pink-50 text-pink-700" : "bg-amber-50 text-amber-800"}`}
        >
          <div className="flex flex-wrap justify-between gap-x-3">
            <span>ရှိရမည့်ငွေ</span>
            <strong className="num">{m.amt(target)}</strong>
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-x-3 border-t border-black/10 pt-2 font-bold">
            {!entered ? (
              <p className="font-normal text-ink-dim">ငွေပမာဏ ထည့်ပြီး ကွာဟချက် စစ်ပါ။</p>
            ) : diff === 0 ? (
              "စာရင်းကိုက်သည်"
            ) : (
              <>
                <span>{diff < 0 ? "လိုငွေ" : "ပိုငွေ"}</span>
                <span className="num">{m.amt(Math.abs(diff))}</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function EntryForm({ shopId, methods, spec }: { shopId: string; methods: PaymentMethod[]; spec: FormSpec }) {
  const m = useMoney();
  const router = useRouter();
  const [rows, setRows] = useState<(Choice & { qty: number; cost: number })[]>([]);
  const [amount, setAmount] = useState(0);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const requestId = useRef("");
  const locked = useRef(false);
  const total = rows.reduce((n, r) => n + r.qty * r.cost, 0);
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
    }
    if (op.kind === "close") {
      const diff = amount - op.expected;
      const summary = diff === 0 ? "စာရင်းကိုက်သည်" : (diff < 0 ? "လိုငွေ " : "ပိုငွေ ") + m.amt(Math.abs(diff));
      if (!window.confirm("လက်တွေ့ရှိငွေ " + m.amt(amount) + "\n" + summary + "\nငွေစာရင်း ပိတ်မလား။")) return;
    }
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
              <input
                className={field}
                name="name"
                placeholder="ဆိုင် သို့မဟုတ် ကုန်ပေးသူအမည်"
                required
                maxLength={100}
                defaultValue={spec.vendor?.name}
              />
            </label>
            <label>
              ဖုန်း
              <input
                type="tel"
                className={field}
                name="phone"
                placeholder="09…"
                maxLength={40}
                defaultValue={spec.vendor?.phone}
              />
            </label>
            <label>
              လိပ်စာ
              <input
                className={field}
                name="address"
                placeholder="လမ်း၊ မြို့နယ်၊ မြို့"
                maxLength={200}
                defaultValue={spec.vendor?.address}
              />
            </label>
          </>
        )}
        {spec.kind === "purchase" && (
          <>
            <label>
              ကုန်ပေးသွင်းသူ
              <span className="relative block">
                <select required className={field + " appearance-none pr-10"} name="vendor" defaultValue={spec.selected}>
                  <option value="">ရွေးပါ</option>
                  {spec.vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-ink-dim"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </span>
            </label>
            <label>
              အဝယ်ဘောင်ချာအမှတ်
              <input className={field} name="reference" placeholder="ဥပမာ INV-001" maxLength={80} />
            </label>
            <Picker
              choices={spec.choices}
              onPick={(item) =>
                setRows((prev) =>
                  prev.some((r) => r.itemId === item.itemId && r.variantId === item.variantId)
                    ? prev.map((r) =>
                        r.itemId === item.itemId && r.variantId === item.variantId ? { ...r, qty: r.qty + 1 } : r,
                      )
                    : [...prev, { ...item, qty: 1, cost: 0 }],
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
            <div aria-live="polite" className="flex flex-wrap justify-between gap-1 rounded-2xl bg-[#f6f4f5] p-4 font-semibold">
              <span>စုစုပေါင်း · {rows.length} မျိုး</span>
              <strong className="num text-base leading-loose">{m.amt(total)}</strong>
            </div>
            <label>
              ယခုပေးငွေ
              <MoneyText className={field} value={amount} onValue={setAmount} max={2000000000} />
            </label>
            <button type="button" className={secondary} onClick={() => setAmount(total)}>
              အပြည့်ပေးမယ်
            </button>
            {(total > 0 || amount > 0) && (
              <div
                className={`rounded-xl px-3 py-2 font-semibold ${amount > total ? "bg-pink-50 text-pink-700" : amount === total ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}
              >
                {amount > total ? "ပေးငွေ များနေပါတယ်" : amount === total ? "အပြည့်ပေးပြီး" : "ပေးရန်ကျန် " + m.amt(total - amount)}
              </div>
            )}
            {amount < total && (
              <label>
                ပေးရမည့်ရက်
                <input type="date" name="date" className={field} />
              </label>
            )}
          </>
        )}
        {spec.kind === "expense" && (
          <fieldset className="min-w-0">
            <legend className="mb-2 font-semibold">အမျိုးအစား</legend>
            <div className="grid grid-cols-2 gap-2">
              {categories.map((c, i) => (
                <label key={c} className="relative cursor-pointer">
                  <input type="radio" className="peer sr-only" name="category" value={c} defaultChecked={i === 0} />
                  <span className="flex min-h-12 items-center justify-center rounded-xl border border-black/10 px-2 py-2 text-center font-semibold peer-checked:bg-[#a8184c] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-pink-500">
                    {c}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {spec.kind === "open" || spec.kind === "close" ? (
          <DrawerAmount amount={amount} setAmount={setAmount} target={spec.kind === "close" ? spec.expected : undefined} />
        ) : (
          (spec.kind === "expense" || spec.kind === "settlement") && (
            <label>
              ငွေပမာဏ ({m.unit})
              <MoneyText className={field + " num text-right font-bold"} value={amount} max={2000000000} onValue={setAmount} />
            </label>
          )
        )}
        {spec.kind === "settlement" && (
          <button type="button" className={secondary} onClick={() => setAmount(spec.left)}>
            အပြည့်ဆပ်မယ် · {m.amt(spec.left)}
          </button>
        )}
        {["expense", "purchase", "settlement"].includes(spec.kind) && (
          <fieldset className="min-w-0">
            <legend className="mb-2 font-semibold">ငွေပေးချေမှု</legend>
            <div className="grid grid-cols-2 gap-2">
              {methods.map((id, i) => (
                <label key={id} className="relative cursor-pointer">
                  <input type="radio" name="method" value={id} defaultChecked={i === 0} className="peer sr-only" />
                  <span className="flex min-h-12 flex-wrap items-center justify-center gap-2 rounded-xl border border-black/10 px-1 py-2 font-semibold peer-checked:bg-[#a8184c] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-pink-500">
                    <MethodMark id={id} size={22} />
                    {methodLabel(id)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {spec.kind !== "supplier" && spec.kind !== "open" && (
          <label>
            မှတ်ချက်
            <input
              placeholder={spec.kind === "close" ? "စာရင်းကွာဟချက် သို့မဟုတ် လွှဲပြောင်းမှတ်ချက်" : undefined}
              name="note"
              className={field}
              maxLength={300}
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
          {spec.kind === "supplier" && spec.vendor ? "ပြင်ဆင်ချက် သိမ်းမယ်" : labels[spec.kind]}
        </button>
      </fieldset>
    </form>
  );
}

export function RefreshDrawer() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className={
        "inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-pink-700 hover:bg-pink-50"
      }
      disabled={pending}
      aria-busy={pending}
      onClick={() => start(() => router.refresh())}
    >
      {pending ? (
        <Spinner />
      ) : (
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
        >
          <path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6" />
        </svg>
      )}
      ပြန်စစ်မယ်
    </button>
  );
}
