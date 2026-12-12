"use client";

import { useState, useTransition } from "react";
import { MoneyText, useMoney } from "@/app/_components/money";
import { Spinner } from "@/app/_components/ui/spinner";
import { MAX_EXTRA_PRESETS, type ExtraPreset } from "@/lib/shop-settings";
import { saveExtraPresets } from "./actions";

type Row = ExtraPreset & { key: number };

/** Owner edits the extra-charge buttons shown at the till; others see them read-only. */
export function PresetsEditor({ initial, canEdit }: { initial: ExtraPreset[]; canEdit: boolean }) {
  const m = useMoney();
  const [rows, setRows] = useState<Row[]>(() => initial.map((x, i) => ({ ...x, key: i })));
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [error, setError] = useState<{ msg: string; index?: number } | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, start] = useTransition();
  const plain = rows.map(({ label, amount, delivery }) => ({ label, amount, ...(delivery ? { delivery: true } : {}) }));
  const dirty = JSON.stringify(plain) !== saved;

  if (!canEdit)
    return (
      <ul className="divide-y divide-black/[.06]">
        {initial.map((x) => (
          <li key={x.label} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
            <span className="font-semibold">
              {x.label}
              {x.delivery ? <span className="ml-2 rounded-full bg-sky-50 px-2 py-0.5 text-[12px] font-semibold text-sky-800">ပို့ခ</span> : null}
            </span>
            <span className="num text-ink-dim">{x.amount ? m.amt(x.amount) : "ဈေး ရိုက်ထည့်"}</span>
          </li>
        ))}
        <li className="pt-2.5 text-[12.5px] leading-[1.6] text-ink-dim">ပိုင်ရှင်ပဲ ပြင်လို့ ရပါတယ်။</li>
      </ul>
    );

  const set = (key: number, patch: Partial<ExtraPreset>) => {
    setOk(false);
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };
  const move = (i: number, d: -1 | 1) => {
    setOk(false);
    setRows((rs) => {
      const next = [...rs];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });
  };

  function save() {
    if (pending) return;
    setError(null);
    start(async () => {
      const res = await saveExtraPresets(plain);
      if (!res.ok) return setError({ msg: res.error, index: res.index });
      setSaved(JSON.stringify(plain.map((p) => ({ ...p, label: p.label.trim() }))));
      setOk(true);
    });
  }

  const field = "h-11 w-full min-w-0 rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-red-400";
  const icon = "grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-dim hover:bg-[#f6f4f5] disabled:opacity-30";

  return (
    <div className="space-y-3">
      <p className="text-[13px] leading-[1.6] text-ink-dim">
        “ငွေရှင်းမယ်” မှာ ဒီခလုတ်တွေ ပေါ်မယ်။ ဈေး ထည့်ထားရင် တစ်ချက်နှိပ်တာနဲ့ ဝင်မယ်၊ 0 ဆို အဲဒီမှာ ရိုက်ထည့်ရမယ်။ <span className="inline-flex translate-y-[2px]"><TruckIcon /></span> ဖွင့်ထားတဲ့ ခလုတ်က ပို့ခ — ပို့ဆောင်မှုနဲ့ ချိတ်မယ်။
      </p>
      {rows.length ? (
        <ul className="space-y-2">
          {rows.map((r, i) => (
            <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_6.5rem_auto] items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_8rem_auto]">
              <input
                value={r.label}
                onChange={(e) => set(r.key, { label: e.target.value })}
                maxLength={40}
                placeholder="ဥပမာ — ပို့ခ"
                aria-label={`ခလုတ် ${i + 1} နာမည်`}
                aria-invalid={error?.index === i}
                className={field}
              />
              <MoneyText
                value={r.amount}
                onValue={(amount) => set(r.key, { amount })}
                max={10_000_000}
                blankZero
                placeholder="0"
                aria-label={`${r.label || `ခလုတ် ${i + 1}`} ဈေး`}
                className={`num text-right font-semibold ${field}`}
              />
              <span className="flex">
                <button
                  type="button"
                  onClick={() => set(r.key, { delivery: !r.delivery })}
                  aria-pressed={!!r.delivery}
                  aria-label={`${r.label || "ဒီခလုတ်"} က ပို့ခ`}
                  title="ပို့ခ ဟုတ်လား"
                  className={`${icon} aria-pressed:bg-sky-50 aria-pressed:text-sky-700`}
                >
                  <TruckIcon />
                </button>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${r.label || "ဒီခလုတ်"} အပေါ်တင်မယ်`} title="အပေါ်တင်မယ်" className={`${icon} max-sm:hidden`}>
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M6 15l6-6 6 6" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOk(false);
                    setRows((rs) => rs.filter((x) => x.key !== r.key));
                  }}
                  aria-label={`${r.label || "ဒီခလုတ်"} ဖယ်မယ်`}
                  title="ဖယ်မယ်"
                  className={`${icon} text-red-600 hover:bg-red-50`}
                >
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-[#f6f4f5] px-4 py-3 text-[14px] text-ink-dim">ခလုတ် မရှိပါ — “အခြား” တစ်ခုပဲ ပေါ်မယ်။</p>
      )}

      {rows.length < MAX_EXTRA_PRESETS ? (
        <button
          type="button"
          onClick={() => {
            setOk(false);
            setRows((rs) => [...rs, { key: Date.now(), label: "", amount: 0 }]);
          }}
          className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M12 5v14M5 12h14" />
          </svg>
          ခလုတ် ထည့်မယ်
        </button>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
          {error.msg}
        </p>
      ) : null}

      <button
        type="button"
        onClick={save}
        disabled={pending || !dirty}
        aria-busy={pending}
        className="btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold disabled:opacity-60"
      >
        {pending ? <Spinner className="h-5 w-5" /> : null}
        {pending ? "သိမ်းနေပါတယ်…" : ok && !dirty ? "သိမ်းပြီးပါပြီ ✓" : "သိမ်းမယ်"}
      </button>
    </div>
  );
}

function TruckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
    </svg>
  );
}
