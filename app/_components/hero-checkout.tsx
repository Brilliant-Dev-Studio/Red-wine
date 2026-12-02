"use client";

import { useState } from "react";

const lines: [string, string, number][] = [
  ["Men's cut", "Myat · Chair 2", 5000],
  ["Beard trim", "Myat · Chair 2", 2500],
  ["Hair wax 100g", "× 1", 8500],
];

const methods = ["Cash", "Wallet", "Transfer"] as const;
type Method = (typeof methods)[number];

const GOAL = 430_000;
const BEFORE = 293_000;
const fmt = (n: number) => n.toLocaleString("en-US");

/* Marketing demo of the checkout loop. Not wired to anything. */
export function HeroCheckout() {
  const [method, setMethod] = useState<Method>("Cash");
  const [paid, setPaid] = useState(false);

  const subtotal = lines.reduce((s, [, , a]) => s + a, 0);
  const discount = Math.round(subtotal * 0.05);
  const total = subtotal - discount;
  const today = paid ? BEFORE + total : BEFORE;
  const pct = Math.round((today / GOAL) * 100);

  return (
    <div className="relative mx-auto w-full max-w-[420px]">
      {/* goal chip */}
      <div className="absolute -left-4 -top-6 z-10 hidden w-[210px] rounded-2xl bg-white p-3.5 shadow-[0_18px_40px_-18px_rgba(28,4,16,.35)] ring-1 ring-line sm:block lg:-left-14">
        <div className="flex items-baseline justify-between text-[11px]">
          <span className="text-ink-dim">Today&rsquo;s goal</span>
          <span className="tnum font-semibold">{pct}%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-pink-100">
          <span
            className="block h-full rounded-full bg-action transition-[width] duration-[600ms] ease-out"
            style={{ width: `${Math.min(pct, 100)}%` }}
          />
        </div>
        <p className="tnum mt-2 text-[11px] text-ink-dim">
          {fmt(today)} / {fmt(GOAL)} MMK
        </p>
      </div>

      <div className="rounded-[24px] bg-white p-6 shadow-[0_40px_80px_-40px_rgba(28,4,16,.35)] ring-1 ring-line">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[15px] font-semibold">Ticket #214</p>
            <p className="text-[12px] text-ink-dim">Today · 14:26</p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors duration-200 ${
              paid ? "bg-pink-950 text-white" : "bg-pink-50 text-pink-text"
            }`}
          >
            {paid ? "Paid" : "Open"}
          </span>
        </div>

        <ul className="mt-5 divide-y divide-line">
          {lines.map(([n, m, a]) => (
            <li key={n} className="flex items-center justify-between py-2.5">
              <span>
                <span className="block text-[14px] font-medium">{n}</span>
                <span className="block text-[12px] text-ink-dim">{m}</span>
              </span>
              <span className="tnum text-[14px] font-semibold">{fmt(a)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-2 space-y-1.5 border-t border-line pt-3 text-[13px]">
          <div className="flex justify-between text-ink-dim">
            <dt>Subtotal</dt>
            <dd className="tnum">{fmt(subtotal)}</dd>
          </div>
          <div className="flex justify-between text-ink-dim">
            <dt>Regular customer −5%</dt>
            <dd className="tnum">−{fmt(discount)}</dd>
          </div>
          <div className="flex items-baseline justify-between pt-2">
            <dt className="text-[14px] font-semibold">Total</dt>
            <dd className="amount text-[30px] leading-none">
              {fmt(total)}
              <small className="ml-1 text-[12px] font-medium tracking-normal text-ink-dim">
                MMK
              </small>
            </dd>
          </div>
        </dl>

        <fieldset className="mt-5" disabled={paid}>
          <legend className="sr-only">Payment method</legend>
          <div className="grid grid-cols-3 gap-2">
            {methods.map((m) => {
              const on = m === method;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setMethod(m)}
                  className={`rounded-xl py-2.5 text-[13px] font-semibold transition-[background-color,box-shadow,color] duration-150 ease-out active:scale-[.97] disabled:cursor-default ${
                    on
                      ? "bg-pink-50 text-ink ring-[1.5px] ring-action"
                      : "bg-white text-ink-dim ring-1 ring-line-strong hover:text-ink"
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </fieldset>

        {paid ? (
          <div className="mt-4 flex items-center justify-between rounded-xl bg-raised px-4 py-3.5">
            <span className="flex items-center gap-2.5 text-[14px] font-semibold">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-action text-white">
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
                  <path
                    d="M3.5 8.5l3 3 6-7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              {method === "Transfer" ? "Slip attached" : "Payment recorded"}
            </span>
            <button
              type="button"
              onClick={() => setPaid(false)}
              className="text-[13px] font-semibold text-pink-text hover:underline"
            >
              New sale
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPaid(true)}
            className="mt-4 w-full rounded-xl bg-action py-3.5 text-[15px] font-bold text-on-action transition-[background-color,transform] duration-150 ease-out hover:bg-action-hover active:scale-[.98]"
          >
            Take {fmt(total)} MMK
          </button>
        )}

        <p className="mt-3 text-center text-[12px] text-ink-dim">
          Myat earns <span className="tnum font-semibold text-ink">1,500</span>{" "}
          commission on this ticket
        </p>
      </div>
    </div>
  );
}
