"use client";

import { createContext, use, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { DEFAULT_CURRENCY, money, type Money } from "@/lib/currency";

/*
 * The shop's currency for client components. The layout passes a promise of
 * the currency code (like the nav's access list) so the page never waits on
 * it; components that format money read it with useMoney().
 */
const Ctx = createContext<Promise<string> | string>(DEFAULT_CURRENCY);

export function MoneyProvider({ currency, children }: { currency: Promise<string> | string; children: ReactNode }) {
  return <Ctx value={currency}>{children}</Ctx>;
}

export function useMoney(): Money {
  const v = use(Ctx);
  return money(typeof v === "string" ? v : use(v));
}

type MoneyTextProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "inputMode"> & {
  /** Amount in the currency's smallest unit. */
  value: number;
  onValue: (minor: number) => void;
  /** Largest allowed amount, in smallest units. */
  max?: number;
  /** Show an empty box for 0 (placeholder shows instead). */
  blankZero?: boolean;
  /** Another currency than the shop's (foreign cash at the till). */
  currency?: string;
};

/**
 * Money input: shows "12,500" / "12.50" and keeps what is being typed (so
 * "12." can become "12.5") while it has focus. Drop-in for
 * <input value={fmt(x)} onChange={…toNum…} inputMode="numeric" />.
 */
export function MoneyText({ value, onValue, max = 1_000_000_000, blankZero = false, currency, onFocus, onBlur, ...rest }: MoneyTextProps) {
  const shopM = useMoney();
  const m = currency ? money(currency) : shopM;
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (blankZero && !value ? "" : m.fmt(value));
  return (
    <input
      {...rest}
      type="text"
      inputMode={m.dec ? "decimal" : "numeric"}
      value={shown}
      onFocus={(e) => {
        setDraft(blankZero && !value ? "" : m.fmt(value));
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setDraft(null);
        onBlur?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        // keep only digits, Myanmar digits, commas and (for cent currencies) one dot
        const clean = m.dec ? raw.replace(/[^\d၀-၉.,]/g, "").replace(/(\..*)\./g, "$1") : raw.replace(/[^\d၀-၉,]/g, "");
        setDraft(clean);
        onValue(Math.min(m.parse(clean), max));
      }}
    />
  );
}
