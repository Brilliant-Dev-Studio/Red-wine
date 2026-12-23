"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/app/_components/ui/spinner";
import { useMoney } from "@/app/_components/money";
import { TZ } from "@/lib/date-range";
import { suggestInvoices } from "./actions";

type Invoices = Awaited<ReturnType<typeof suggestInvoices>>;
type Props = { shopId: string; initial: string; period: string; recent: Invoices | null };

export function InvoiceSearch({ shopId, initial, period, recent }: Props) {
  const [text, setText] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [found, setFound] = useState<{ q: string; rows: Invoices; error?: boolean } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const { amt } = useMoney();
  const q = text.trim();
  const result = !q && recent ? { rows: recent, error: false } : found?.q === q ? found : null;
  const options = result?.rows ?? [];

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!form.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (!open || (!q && recent)) return;
    let cancelled = false;
    const timer = setTimeout(
      async () => {
        try {
          const rows = await suggestInvoices(q, shopId);
          if (!cancelled) setFound({ q, rows });
        } catch {
          if (!cancelled) setFound({ q, rows: [], error: true });
        }
      },
      q ? 220 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, open, recent, shopId]);

  function navigate(receipt?: string) {
    setOpen(false);
    input.current?.blur();
    const params = new URLSearchParams(period);
    if (q) params.set("q", q);
    if (receipt) params.set("receipt", receipt);
    start(() => router.push("/app/returns?" + params.toString()));
  }
  function show() {
    if (!open) setActive(-1);
    setOpen(true);
  }
  return (
    <form
      ref={form}
      className="relative mt-3 flex min-w-0 gap-2 md:mt-0"
      onSubmit={(e) => {
        e.preventDefault();
        navigate();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      {Array.from(new URLSearchParams(period)).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div className="flex min-w-0 flex-1 items-center rounded-2xl bg-[#f6f4f5] ring-1 ring-black/5 focus-within:ring-pink-500">
        <input
          ref={input}
          type="search"
          role="combobox"
          name="q"
          aria-label="ဘေလ်ရှာရန်"
          aria-autocomplete="list"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-activedescendant={open && options[active] ? id + "-" + active : undefined}
          value={text}
          maxLength={100}
          placeholder="#123၊ ဖုန်း၊ ပစ္စည်း…"
          disabled={pending}
          className="min-h-12 min-w-0 flex-1 bg-transparent pl-3 text-base leading-loose outline-none"
          onFocus={show}
          onClick={show}
          onChange={(e) => {
            setText(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" && open) {
              e.preventDefault();
              setOpen(false);
            }
            if (e.key === "Enter" && open && options[active]) {
              e.preventDefault();
              navigate(options[active].id);
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              const n = options.length;
              if (!n) return;
              const next = e.key === "ArrowDown" ? (!open ? 0 : (active + 1) % n) : !open || active <= 0 ? n - 1 : active - 1;
              setActive(next);
              document.getElementById(id + "-" + next)?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        <button
          type="button"
          disabled={pending}
          aria-label="ဘေလ်စာရင်း"
          aria-expanded={open}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (open) setOpen(false);
            else {
              input.current?.focus();
              show();
            }
          }}
          className="grid h-11 w-11 shrink-0 place-items-center text-ink-dim"
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={open ? "rotate-180" : ""}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="btn-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold"
      >
        {pending && <Spinner />}ရှာမယ်
      </button>
      {open && (
        <div
          className="absolute inset-x-0 top-[calc(100%+6px)] z-[25] max-h-[min(22rem,45dvh)] overflow-y-auto overscroll-contain rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-black/10"
          onMouseDown={(e) => e.preventDefault()}
        >
          <p role="status" className="flex items-center gap-2 px-3 py-2 text-sm leading-loose text-ink-dim">
            {!result ? (
              <>
                <Spinner />
                ရှာနေပါတယ်…
              </>
            ) : result.error ? (
              "ရှာမရသေးပါ။ ရှာမယ် ခလုတ်ကို နှိပ်ပါ။"
            ) : !options.length ? (
              "ဘေလ် မတွေ့ပါ။"
            ) : q ? (
              "ကိုက်ညီတဲ့ ဘေလ်များ"
            ) : (
              "နောက်ဆုံး ဘေလ်များ"
            )}
          </p>
          <ul id={id} role="listbox" aria-label="ဘေလ်များ" aria-busy={!result}>
            {options.map((b, i) => (
              <li
                key={b.id}
                id={id + "-" + i}
                role="option"
                aria-selected={i === active}
                onClick={() => navigate(b.id)}
                onMouseMove={() => setActive(i)}
                className={`flex min-h-12 cursor-pointer flex-wrap items-center justify-between gap-x-2 rounded-xl px-3 py-2 text-sm leading-loose hover:bg-pink-50 ${active === i ? "bg-pink-50" : ""}`}
              >
                <div className="min-w-0 flex-1 basis-32">
                  <strong className="text-pink-700">#{b.no ? String(b.no).padStart(5, "0") : b.id.slice(0, 8)}</strong> ·{" "}
                  {b.name || "ဧည့်သည်"}
                  <p className="text-xs leading-loose text-ink-dim">
                    {b.at.toLocaleString("en-GB", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                <div className="text-right">
                  <strong className="num">{amt(b.total)}</strong>
                  <p className="text-xs leading-loose text-ink-dim">{b.due ? "အကြွေးကျန်" : b.count + " ခု"}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
