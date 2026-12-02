"use client";

import { useState } from "react";

/* TODO: placeholder pricing — confirm real MMK figures once billing is
   settled. Yearly = 10 months' price. */
const PER_SHOP = 25_000;
const stops = [1, 2, 3, 5, 10];
const fmt = (n: number) => n.toLocaleString("en-US");

export function PriceSlider() {
  const [i, setI] = useState(0);
  const [yearly, setYearly] = useState(false);
  const shops = stops[i];
  const monthly = shops * PER_SHOP;
  const shown = yearly ? monthly * 10 : monthly;

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor="shops" className="mm-body text-[14px] font-semibold">
          ဆိုင်ခွဲ အရေအတွက်
        </label>
        <div className="inline-flex rounded-full bg-raised p-1 text-[12.5px] font-semibold ring-1 ring-line">
          {[
            ["လစဉ်", false],
            ["နှစ်စဉ် (၂ လ အခမဲ့)", true],
          ].map(([label, val]) => (
            <button
              key={String(val)}
              type="button"
              aria-pressed={yearly === val}
              onClick={() => setYearly(val as boolean)}
              className={`mm-body rounded-full px-3 py-1 transition-colors duration-150 ${
                yearly === val ? "bg-white text-ink shadow-sm" : "text-ink-dim"
              }`}
            >
              {label as string}
            </button>
          ))}
        </div>
      </div>

      <input
        id="shops"
        type="range"
        min={0}
        max={stops.length - 1}
        step={1}
        value={i}
        onChange={(e) => setI(Number(e.target.value))}
        aria-valuetext={`${shops} ဆိုင်`}
        className="range mt-6 w-full"
        style={{ "--fill": `${(i / (stops.length - 1)) * 100}%` } as React.CSSProperties}
      />
      <div className="tnum mt-2 flex justify-between text-[12px] font-semibold text-ink-dim">
        {stops.map((s, k) => (
          <button
            key={s}
            type="button"
            onClick={() => setI(k)}
            className={k === i ? "text-pink-text" : "hover:text-ink"}
          >
            {s}
          </button>
        ))}
      </div>

      <p className="mt-8 flex flex-wrap items-baseline gap-x-2">
        <span key={shown} className="amount pop-in text-[clamp(2.4rem,6vw,3.2rem)] leading-none">
          {fmt(shown)}
        </span>
        <span className="mm-body text-[14px] text-ink-dim">
          ကျပ် / {yearly ? "တစ်နှစ်" : "တစ်လ"} · ဆိုင် {shops} ဆိုင်
        </span>
      </p>
    </div>
  );
}
