"use client";

import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Spinner } from "@/app/_components/ui/spinner";
import type { OptionSetRow } from "@/lib/option-sets-data";
import { TagInput } from "../item-form";
import { addStarterSet, deleteOptionSet, saveOptionSet } from "./actions";

/* Reusable Size / colour lists. Linked categories get them filled in when a
   new product is added; each item keeps its own copy after that. */

type Cat = { id: string; name: string };
const OPTION_PRESETS = ["Size", "အရောင်", "ပမာဏ", "အရသာ"];
const STARTERS = [
  ["shirt", "အင်္ကျီ size", "S – XXL"],
  ["pants", "ဘောင်းဘီ size", "28 – 36"],
  ["shoes", "ဖိနပ် size", "36 – 44"],
  ["color", "အရောင်", "အဖြူ၊ အမည်း…"],
] as const;

/** `embedded`: shown as a tab inside Settings (no back link, smaller heading). */
export function OptionSetsView({ sets, categories, embedded = false }: { sets: OptionSetRow[]; categories: Cat[]; embedded?: boolean }) {
  const [edit, setEdit] = useState<OptionSetRow | "new" | null>(null);
  const [del, setDel] = useState<OptionSetRow | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const starters = STARTERS.filter(([, name]) => !sets.some((s) => s.name === name));

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {embedded ? (
            <h2 className="text-[18px] leading-normal">Size / အရောင် စာရင်း</h2>
          ) : (
            <>
              <Link href="/app/products" className="-ml-2 inline-flex h-11 items-center gap-1 rounded-full px-2 text-[13.5px] font-semibold text-ink-dim hover:text-pink-700">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M15 6l-6 6 6 6" />
                </svg>
                ကုန်ပစ္စည်းများ
              </Link>
              <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">Size / အရောင် စာရင်း</h1>
            </>
          )}
          <p className="text-[13.5px] leading-[1.6] text-ink-dim">တစ်ခါ သတ်မှတ်ထားရင် ပစ္စည်းထည့်တိုင်း ပြန်ရိုက်စရာ မလိုတော့ဘူး</p>
        </div>
        <button type="button" onClick={() => setEdit("new")} className="btn-primary inline-flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-semibold max-sm:w-full max-sm:justify-center">
          <span aria-hidden className="text-[20px] leading-none">+</span>
          စာရင်း အသစ်
        </button>
      </div>

      <ol className="grid gap-2 rounded-3xl bg-white p-4 text-[13.5px] leading-[1.6] ring-1 ring-black/[.06] sm:grid-cols-3 sm:p-5">
        {[
          ["စာရင်း လုပ်မယ်", "ဥပမာ အင်္ကျီ size = S, M, L, XL"],
          ["အုပ်စုနဲ့ ချိတ်မယ်", "ဥပမာ “အင်္ကျီ” အုပ်စု"],
          ["ပစ္စည်း ထည့်ရင် အလိုလို ဖြည့်ပေးမယ်", "မရှိတဲ့ size ကို × နဲ့ ဖြုတ်ရုံပဲ"],
        ].map(([t, d], i) => (
          <li key={t} className="flex gap-3">
            <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-pink-50 text-[13px] font-bold text-pink-700">{i + 1}</span>
            <span>
              <span className="block font-semibold">{t}</span>
              <span className="text-ink-dim">{d}</span>
            </span>
          </li>
        ))}
      </ol>

      {starters.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-ink-dim">အမြန် ထည့်မယ်:</span>
          {starters.map(([key, name, hint]) => (
            <button
              key={key}
              type="button"
              disabled={pending}
              aria-busy={adding === key}
              onClick={() => {
                setAdding(key);
                start(async () => {
                  await addStarterSet(key);
                  setAdding(null);
                });
              }}
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[13.5px] font-semibold ring-1 ring-black/10 hover:bg-pink-50 disabled:opacity-60"
            >
              {adding === key ? <Spinner className="h-4 w-4" /> : <span aria-hidden className="text-[17px] leading-none text-pink-600">+</span>}
              {name}
              <span className="num font-medium text-ink-dim">{hint}</span>
            </button>
          ))}
        </div>
      ) : null}

      {sets.length ? (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sets.map((s) => (
            <li key={s.id} className="flex flex-col rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-[16px] leading-[1.6]">{s.name}</h2>
                  <p className="text-[12.5px] text-ink-dim">
                    Option: <span className="font-semibold text-pink-950">{s.option}</span> · <span className="num">{s.values.length}</span> ခု
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => setDel(s)}
                    aria-label={`${s.name} ဖျက်မယ်`}
                    title="ဖျက်မယ်"
                    className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim hover:bg-red-50 hover:text-red-700"
                  >
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                    </svg>
                  </button>
                  <button type="button" onClick={() => setEdit(s)} className="inline-flex h-11 items-center rounded-xl px-3.5 text-[13.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
                    ပြင်မယ်
                  </button>
                </div>
              </div>
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`${s.name} တန်ဖိုးများ`}>
                {s.values.slice(0, 14).map((v) => (
                  <li key={v} className="rounded-lg bg-pink-50 px-2.5 py-1 text-[13px] font-semibold text-pink-800">
                    {v}
                  </li>
                ))}
                {s.values.length > 14 ? <li className="num rounded-lg bg-[#f4f1f2] px-2.5 py-1 text-[13px] font-semibold text-ink-dim">+{s.values.length - 14}</li> : null}
              </ul>
              <p className="mt-auto pt-3 text-[12.5px] leading-[1.6]">
                {s.categories.length ? (
                  <span className="text-ink-dim">
                    အလိုလို ဖြည့်မယ့် အုပ်စု: <span className="font-semibold text-pink-950">{s.categories.join("၊ ")}</span>
                  </span>
                ) : (
                  <span className="text-amber-800">အုပ်စု မချိတ်ရသေး — ပစ္စည်းထည့်ရင် လက်နဲ့ ရွေးရမယ်</span>
                )}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <section className="grid place-items-center rounded-3xl bg-white px-6 py-12 text-center ring-1 ring-black/[.06]">
          <Icon3D name="package" size={56} />
          <h2 className="mt-3 text-[17px]">စာရင်း မရှိသေးပါ</h2>
          <p className="mt-1 max-w-md text-[14px] leading-[1.6] text-ink-dim">အပေါ်က “အမြန် ထည့်မယ်” ကို နှိပ်ပါ၊ ဒါမှမဟုတ် ကိုယ့်ဆိုင်နဲ့ ကိုက်တဲ့ စာရင်း အသစ် လုပ်ပါ။</p>
        </section>
      )}

      {edit ? <SetSheet set={edit === "new" ? null : edit} sets={sets} categories={categories} onClose={() => setEdit(null)} /> : null}
      {del ? <ConfirmDelete set={del} onClose={() => setDel(null)} /> : null}
    </div>
  );
}

const input =
  "h-12 w-full rounded-xl bg-white px-3.5 text-[16px] ring-1 ring-black/10 outline-none placeholder:text-ink-dim/45 focus:ring-2 focus:ring-pink-400 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-red-300 sm:text-[15px]";

function SetSheet({ set, sets, categories, onClose }: { set: OptionSetRow | null; sets: OptionSetRow[]; categories: Cat[]; onClose: () => void }) {
  const titleId = useId();
  const [name, setName] = useState(set?.name ?? "");
  const [option, setOption] = useState(set?.option ?? "Size");
  const [values, setValues] = useState<string[]>(set?.values ?? []);
  const [cats, setCats] = useState<string[]>(set?.categoryIds ?? []);
  const [error, setError] = useState<{ text: string; field?: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, pending]);

  // Other lists already filling in a category with the same option name.
  const clash = (catId: string) => sets.find((s) => s.id !== set?.id && s.option === option.trim() && s.categoryIds.includes(catId));

  const save = () => {
    setError(null);
    start(async () => {
      const res = await saveOptionSet({ id: set?.id, name, option, values, categoryIds: cats });
      if (res.ok) onClose();
      else setError({ text: res.error, field: res.field });
    });
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="absolute inset-0 hidden bg-[#141012]/45 backdrop-blur-[2px] sm:block" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        noValidate
        className="panel-in absolute inset-0 flex flex-col bg-[#faf8f9] sm:left-auto sm:w-[min(520px,92vw)] sm:shadow-[-30px_0_80px_-30px_rgba(28,4,16,.45)]"
      >
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-black/[.06] bg-white px-3 sm:px-5">
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim hover:bg-[#f6f4f5] hover:text-pink-950">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-[17px]">
            {set ? "စာရင်း ပြင်မယ်" : "စာရင်း အသစ်"}
          </h2>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {error ? (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-700">
              {error.text}
            </p>
          ) : null}

          <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/[.06]">
            <div>
              <label htmlFor="set-name" className="mb-1.5 block text-[13.5px] font-semibold">
                စာရင်း နာမည် <span className="text-pink-600">*</span>
              </label>
              <input id="set-name" className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" placeholder="ဥပမာ အင်္ကျီ size" aria-invalid={error?.field === "name" || undefined} autoFocus={!set} />
            </div>
            <div>
              <label htmlFor="set-option" className="mb-1.5 block text-[13.5px] font-semibold">
                ပစ္စည်းပေါ်မှာ ပြမယ့် နာမည် <span className="text-pink-600">*</span>
              </label>
              <input id="set-option" className={input} value={option} onChange={(e) => setOption(e.target.value)} autoComplete="off" placeholder="ဥပမာ Size" aria-invalid={error?.field === "option" || undefined} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {OPTION_PRESETS.filter((p) => p !== option).map((p) => (
                  <button key={p} type="button" onClick={() => setOption(p)} className="h-9 rounded-full bg-white px-3 text-[13px] font-semibold ring-1 ring-black/10 hover:bg-pink-50">
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[13.5px] font-semibold">
                တန်ဖိုးများ <span className="text-pink-600">*</span> <span className="num font-medium text-ink-dim">({values.length})</span>
              </p>
              <div className={error?.field === "values" ? "rounded-xl ring-2 ring-red-300" : ""}>
                <TagInput values={values} label={option || "Option"} onChange={setValues} />
              </div>
              <p className="mt-1.5 text-[12.5px] leading-[1.6] text-ink-dim">ကော်မာ (,) ခံပြီး ဒါမှမဟုတ် Enter နှိပ်ပြီး ထည့်ပါ။ ထည့်တဲ့ အစဉ်အတိုင်း ပြမယ်။</p>
            </div>
          </section>

          <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/[.06]">
            <div>
              <h3 className="text-[15px]">ဘယ်အုပ်စုမှာ အလိုလို ဖြည့်မလဲ</h3>
              <p className="text-[12.5px] leading-[1.6] text-ink-dim">ဒီအုပ်စုထဲ ပစ္စည်းအသစ် ထည့်ရင် ဒီစာရင်းကို ဖြည့်ပေးမယ်။ ရှိပြီးသား ပစ္စည်းတွေကို မထိဘူး။</p>
            </div>
            {categories.length ? (
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const on = cats.includes(c.id);
                  const other = on ? clash(c.id) : undefined;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => setCats(on ? cats.filter((x) => x !== c.id) : [...cats, c.id])}
                      title={other ? `“${other.name}” လည်း ဒီအုပ်စုမှာ ${option} ဖြည့်နေတယ်` : undefined}
                      className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold ring-1 transition-colors ${on ? "bg-pink-600 text-white ring-pink-600" : "bg-white ring-black/10 hover:bg-pink-50"}`}
                    >
                      {on ? (
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M5 12l5 5 9-10" />
                        </svg>
                      ) : null}
                      {c.name}
                      {other ? <span className="rounded-full bg-white/25 px-1.5 text-[11px]">ထပ်နေ</span> : null}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl bg-[#faf8f9] px-4 py-3 text-[13.5px] leading-[1.6] text-ink-dim">အုပ်စု မရှိသေးပါ။ ပစ္စည်းထည့်တဲ့အခါ “အုပ်စု” မှာ နာမည်ရိုက်ရင် အုပ်စု ဖြစ်လာမယ်။</p>
            )}
          </section>
        </div>

        <div className="shrink-0 border-t border-black/[.06] bg-white p-3 sm:px-6">
          <button type="submit" disabled={pending} aria-busy={pending} className="btn-primary inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold disabled:opacity-70">
            {pending ? <Spinner className="h-4 w-4" /> : null}
            သိမ်းမယ်
          </button>
        </div>
      </form>
    </div>
  );
}

function ConfirmDelete({ set, onClose }: { set: OptionSetRow; onClose: () => void }) {
  const [pending, start] = useTransition();
  return (
    <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center" role="alertdialog" aria-modal="true" aria-label={`${set.name} ဖျက်မယ်`}>
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <div className="relative w-full rounded-t-3xl bg-white p-5 sm:max-w-[420px] sm:rounded-3xl sm:p-6">
        <h2 className="text-[17px]">“{set.name}” ဖျက်မလား?</h2>
        <p className="mt-1.5 text-[14px] leading-[1.6] text-ink-dim">စာရင်းပဲ ပျက်မယ်။ ဒီစာရင်းနဲ့ ထည့်ထားပြီးသား ပစ္စည်းတွေရဲ့ size/အရောင်တွေ မပျက်ဘူး။</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} disabled={pending} className="h-12 rounded-full text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
            မဖျက်တော့ဘူး
          </button>
          <button
            type="button"
            disabled={pending}
            aria-busy={pending}
            onClick={() =>
              start(async () => {
                await deleteOptionSet(set.id);
                onClose();
              })
            }
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-red-600 text-[15px] font-semibold text-white hover:bg-red-700 disabled:opacity-70"
          >
            {pending ? <Spinner className="h-4 w-4" /> : null}
            ဖျက်မယ်
          </button>
        </div>
      </div>
    </div>
  );
}
