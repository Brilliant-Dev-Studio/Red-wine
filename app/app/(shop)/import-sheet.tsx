"use client";

import { useEffect, useId, useState } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import type { ImportResult, ImportSummary } from "@/lib/import-types";

/*
 * "Excel ထည့်မယ်": download the template, pick a filled-in .xlsx / .csv, see
 * what will be added / updated / skipped (and which rows have problems), then
 * import. The same file goes to the server twice: check, then do.
 */

type Run = (commit: boolean, form: FormData) => Promise<ImportResult>;

export function ImportButton({ label, noun, template, run, className }: { label?: string; noun: string; template: string; run: Run; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          "inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] max-sm:flex-1"
        }
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z" />
          <path d="M14 3v6h6M12 18v-6M9 15l3-3 3 3" />
        </svg>
        {label ?? "Excel ထည့်မယ်"}
      </button>
      {open ? <ImportSheet noun={noun} template={template} run={run} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ImportSheet({ noun, template, run, onClose }: { noun: string; template: string; run: Run; onClose: () => void }) {
  const titleId = useId();
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [update, setUpdate] = useState(true);
  const [busy, setBusy] = useState<"check" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportSummary | null>(null);
  const [done, setDone] = useState<ImportSummary | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [busy, onClose]);

  async function send(commit: boolean) {
    if (!file || busy) return;
    setBusy(commit ? "import" : "check");
    setError(null);
    const form = new FormData();
    form.set("file", file);
    form.set("update", update ? "on" : "off");
    try {
      const res = await run(commit, form);
      if (!res.ok) {
        setError(res.error);
        setPreview(null);
      } else if (res.done) setDone(res.summary);
      else setPreview(res.summary);
    } catch {
      setError("တင်လို့ မရပါ။ အင်တာနက် စစ်ပြီး ပြန်စမ်းပါ။");
    } finally {
      setBusy(null);
    }
  }

  function pick(f: File | null) {
    setFile(f);
    setPreview(null);
    setError(null);
  }

  const changes = preview ? preview.add + preview.update : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !busy && onClose()} className="absolute inset-0 bg-[#141012]/50 backdrop-blur-[2px]" />
      <div className="relative flex max-h-[92svh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_-20px_60px_-20px_rgba(0,0,0,.4)] sm:max-w-[640px] sm:rounded-[28px]">
        <div className="flex shrink-0 items-center justify-between border-b border-black/[.06] px-5 py-4 sm:px-6">
          <h2 id={titleId} className="text-[18px] leading-normal">
            {noun} Excel နဲ့ ထည့်မယ်
          </h2>
          <button type="button" onClick={() => !busy && onClose()} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-pink-50 hover:text-pink-600">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {done ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-900">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <p className="text-[14.5px] leading-[1.7]">
                  ထည့်ပြီးပါပြီ — အသစ် <b className="num">{done.add}</b> ခု၊ update <b className="num">{done.update}</b> ခု
                  {done.skip ? (
                    <>
                      ၊ ကျော် <b className="num">{done.skip}</b> ခု
                    </>
                  ) : null}
                  {done.problems.length ? (
                    <>
                      ၊ မထည့်ရ <b className="num">{done.problems.length}</b> ကြောင်း
                    </>
                  ) : null}
                  ။
                </p>
              </div>
              {done.problems.length ? <Problems list={done.problems} /> : null}
            </div>
          ) : (
            <div className="space-y-5">
              <ol className="space-y-3 text-[14px] leading-[1.7]">
                <li className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Step n="၁" />
                  <span className="min-w-0 flex-1">Template ဒေါင်းပြီး Excel / Google Sheets မှာ ဖြည့်ပါ။</span>
                  <a href={template} download className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold text-pink-700 ring-1 ring-black/10 hover:bg-pink-50 max-sm:w-full max-sm:justify-center">
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
                    </svg>
                    Template (.xlsx)
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <Step n="၂" />
                  <span className="min-w-0 flex-1">ဖြည့်ပြီးသား ဖိုင် (.xlsx / .csv) ကို ရွေးပါ။ “CSV ထုတ်မယ်” နဲ့ ထုတ်ထားတဲ့ ဖိုင်ကို ပြင်ပြီး ပြန်တင်လည်း ရပါတယ်။</span>
                </li>
              </ol>

              <label
                htmlFor={inputId}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  pick(e.dataTransfer.files?.[0] ?? null);
                }}
                className="flex min-h-[96px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-pink-200 bg-pink-50/40 px-4 py-5 text-center hover:bg-pink-50"
              >
                <span className="text-[15px] font-semibold text-pink-800">{file ? file.name : "ဖိုင် ရွေးမယ်"}</span>
                <span className="text-[12.5px] text-ink-dim">{file ? `${Math.ceil(file.size / 1024)} KB · ပြောင်းချင်ရင် ထပ်နှိပ်ပါ` : ".xlsx ဒါမှမဟုတ် .csv · 900KB အောက် · 2,000 ကြောင်းအထိ"}</span>
                <input
                  id={inputId}
                  type="file"
                  accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                  className="sr-only"
                  onChange={(e) => pick(e.target.files?.[0] ?? null)}
                />
              </label>

              <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[14px] leading-[1.7]">
                <input type="checkbox" checked={update} onChange={(e) => { setUpdate(e.target.checked); setPreview(null); }} className="mt-1 h-5 w-5 shrink-0 accent-pink-600" />
                <span>
                  ရှိပြီးသား {noun}ကို ဖိုင်ထဲက အတိုင်း update လုပ်မယ်
                  <span className="block text-[12.5px] text-ink-dim">မရွေးရင် အသစ်တွေပဲ ထည့်ပြီး ရှိပြီးသားကို ကျော်မယ်။ ကွက်လပ် ချန်ထားတာက မူလအတိုင်း ရှိမယ်။</span>
                </span>
              </label>

              {error ? (
                <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] leading-[1.7] text-red-700">
                  {error}
                </p>
              ) : null}

              {preview ? (
                <div className="space-y-3" aria-live="polite">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                      ["အသစ်", preview.add, "bg-emerald-50 text-emerald-800"],
                      ["Update", preview.update, "bg-sky-50 text-sky-800"],
                      ["ကျော်", preview.skip + preview.problems.length, "bg-[#f4f1f2] text-ink-dim"],
                    ].map(([k, v, c]) => (
                      <div key={k as string} className={`rounded-2xl px-2 py-2.5 ${c}`}>
                        <p className="num text-[20px] font-bold leading-tight">{v as number}</p>
                        <p className="text-[12.5px] font-semibold">{k as string}</p>
                      </div>
                    ))}
                  </div>
                  {preview.unknownColumns.length ? (
                    <p className="rounded-2xl bg-amber-50 px-4 py-2.5 text-[13px] leading-[1.7] text-amber-900">
                      မသိတဲ့ ကော်လံ (ထည့်မှာ မဟုတ်): {preview.unknownColumns.join("၊ ")}
                    </p>
                  ) : null}
                  {preview.problems.length ? <Problems list={preview.problems} /> : null}
                  {preview.sample.length ? (
                    <ul className="divide-y divide-black/[.05] rounded-2xl ring-1 ring-black/[.06]">
                      {preview.sample.map((r) => (
                        <li key={r.line} className="flex items-start gap-3 px-3 py-2.5 text-[13.5px] leading-[1.6]">
                          <span className="num w-9 shrink-0 pt-px text-right text-[12px] text-ink-dim">#{r.line}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{r.name}</span>
                            {r.detail ? <span className="block text-[12.5px] text-ink-dim">{r.detail}</span> : null}
                          </span>
                          <ActionTag a={r.action} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {preview.add + preview.update + preview.skip > preview.sample.length ? (
                    <p className="text-[12.5px] text-ink-dim">ပထမ {preview.sample.length} ကြောင်းကိုပဲ ပြထားပါတယ်။</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-black/[.06] px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          {done ? (
            <button type="button" onClick={onClose} className="btn-primary h-12 rounded-full px-8 text-[15px] font-semibold">
              ပြီးပြီ
            </button>
          ) : (
            <>
              <button type="button" onClick={onClose} disabled={!!busy} className="h-12 rounded-full px-6 text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2] disabled:opacity-50">
                မလုပ်တော့ဘူး
              </button>
              {preview && changes ? (
                <button
                  type="button"
                  onClick={() => send(true)}
                  disabled={!!busy}
                  aria-busy={busy === "import" || undefined}
                  className="btn-primary inline-flex h-12 min-w-[12rem] items-center justify-center gap-2.5 rounded-full px-6 text-[15px] font-semibold disabled:cursor-wait disabled:opacity-80"
                >
                  {busy === "import" ? <Spinner className="h-[18px] w-[18px]" /> : null}
                  <span className="num">{changes}</span> ခု ထည့်မယ်
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => send(false)}
                  disabled={!file || !!busy}
                  aria-busy={busy === "check" || undefined}
                  className="btn-primary inline-flex h-12 min-w-[12rem] items-center justify-center gap-2.5 rounded-full px-6 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy === "check" ? <Spinner className="h-[18px] w-[18px]" /> : null}
                  {preview ? "ပြန်စစ်မယ်" : "ဖိုင် စစ်မယ်"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Step({ n }: { n: string }) {
  return <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-pink-100 text-[13px] font-bold text-pink-800">{n}</span>;
}

function ActionTag({ a }: { a: "add" | "update" | "skip" }) {
  const map = { add: ["အသစ်", "bg-emerald-50 text-emerald-800"], update: ["Update", "bg-sky-50 text-sky-800"], skip: ["ကျော်", "bg-[#f4f1f2] text-ink-dim"] } as const;
  return <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${map[a][1]}`}>{map[a][0]}</span>;
}

function Problems({ list }: { list: { line: number; msg: string }[] }) {
  return (
    <div className="rounded-2xl bg-red-50 px-4 py-3 text-red-800">
      <p className="text-[13.5px] font-semibold">မထည့်ရမယ့် အကြောင်း {list.length} ကြောင်း</p>
      <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto text-[13px] leading-[1.6]">
        {list.slice(0, 100).map((p, i) => (
          <li key={i}>
            <span className="num font-semibold">#{p.line}</span> {p.msg}
          </li>
        ))}
      </ul>
    </div>
  );
}
