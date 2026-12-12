"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Spinner } from "@/app/_components/ui/spinner";
import { cancelTransfer, receiveTransfer } from "../actions";
import { Svg } from "../bits";

type Line = {
  id: string;
  name: string;
  variant: string | null;
  unit: string;
  qty: number;
  imageUrl: string | null;
  match: { name: string; variant: string | null; stock: number } | null;
  canCreate: boolean;
};

const toInt = (s: string) => {
  const t = s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/[,\s]/g, "");
  return /^\d+$/.test(t) ? Number(t) : NaN;
};

/** Count what arrived (defaults to everything sent) and add it to this shop. */
export function ReceiveForm({ id, lines }: { id: string; lines: Line[] }) {
  const router = useRouter();
  const [got, setGot] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((l) => [l.id, String(l.qty)])));
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows = lines.map((l) => {
    const n = toInt(got[l.id] ?? "");
    const bad = Number.isNaN(n) || n < 0 || n > l.qty;
    const blocked = !l.match && !l.canCreate && n > 0;
    return { l, n, bad, blocked };
  });
  const short = rows.reduce((t, r) => t + (r.bad ? 0 : r.l.qty - r.n), 0);
  const fresh = rows.filter((r) => !r.l.match && !r.bad && r.n > 0).length;
  const ok = rows.every((r) => !r.bad && !r.blocked);

  const submit = async () => {
    if (!ok || pending) return;
    setPending(true);
    setError(null);
    const res = await receiveTransfer({ id, note, lines: rows.map((r) => ({ lineId: r.l.id, qty: r.n })) });
    if (res.ok) {
      router.refresh();
      return;
    }
    setError(res.error);
    setPending(false);
  };

  return (
    <section aria-labelledby="recv-h" className="rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="recv-h" className="text-[15px] font-semibold leading-normal">
          ရောက်လာတာ စစ်ပြီး လက်ခံပါ
        </h2>
        <button
          type="button"
          onClick={() => setGot(Object.fromEntries(lines.map((l) => [l.id, String(l.qty)])))}
          className="inline-flex h-11 items-center rounded-full px-3 text-[13.5px] font-semibold text-pink-700 hover:bg-pink-50"
        >
          အကုန် ရောက်တယ်
        </button>
      </div>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-dim">ရောက်တဲ့ အရေအတွက်ကို ပြင်ပါ။ လိုနေတာရှိရင် လွှဲစာမှာ မှတ်ထားမယ်။</p>

      <ul className="mt-3 divide-y divide-black/[.05]">
        {rows.map(({ l, n, bad, blocked }) => (
          <li key={l.id} className="py-3">
            <div className="flex items-center gap-3">
              <ItemThumb src={l.imageUrl} name={l.name} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-medium leading-normal">{l.name}</span>
                <span className="num block text-[12.5px] leading-normal text-ink-dim">
                  {l.variant ? `${l.variant} · ` : ""}ပို့တာ {l.qty} {l.unit}
                </span>
              </span>
              <label className="w-24 shrink-0 sm:w-28">
                <span className="sr-only">{l.name} ရောက်တဲ့ အရေအတွက်</span>
                <input
                  value={got[l.id] ?? ""}
                  onChange={(e) => setGot((g) => ({ ...g, [l.id]: e.target.value }))}
                  inputMode="numeric"
                  autoComplete="off"
                  aria-invalid={bad}
                  className={`num h-11 w-full rounded-xl px-3 text-right text-[16px] font-semibold ring-1 focus:outline-none focus:ring-2 ${bad ? "bg-red-50 ring-red-300 focus:ring-red-400" : "bg-white ring-black/10 focus:ring-pink-400"}`}
                />
              </label>
            </div>
            <p className={`num mt-1.5 pl-[52px] text-[12.5px] leading-normal ${bad || blocked ? "font-semibold text-red-700" : l.match ? "text-ink-dim" : "text-indigo-700"}`}>
              {bad
                ? `0 ကနေ ${l.qty} ကြား ထည့်ပါ`
                : blocked
                  ? "ဒီဆိုင်မှာ မရှိသေးပြီး မူရင်းပစ္စည်းလည်း ဖျက်ထားလို့ ပစ္စည်းစာရင်းထဲ အရင် ထည့်ပါ"
                  : l.match
                    ? `ဒီဆိုင်က “${l.match.name}${l.match.variant ? ` · ${l.match.variant}` : ""}” ထဲ ဝင်မယ် (လက်ကျန် ${l.match.stock} → ${l.match.stock + n})`
                    : n > 0
                      ? "ဒီဆိုင်မှာ မရှိသေးလို့ ပစ္စည်းအသစ် အဖြစ် ထည့်ပေးမယ် (ဈေး၊ ပုံ၊ barcode ပါ ကူးမယ်)"
                      : "ဘာမှ မထည့်ပါ"}
              {!bad && n < l.qty ? <span className="ml-1 font-semibold text-red-700">· {l.qty - n} လို</span> : null}
            </p>
          </li>
        ))}
      </ul>

      <label className="mt-3 block">
        <span className="text-[13px] font-semibold text-ink-dim">မှတ်ချက် (မထည့်လည်း ရ)</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={300}
          placeholder={short ? "ဥပမာ — ၂ ဘူး ပေါက်ပြီး ရောက်တယ်" : ""}
          className="mt-1 w-full resize-none rounded-xl bg-[#f6f4f5] px-3 py-2.5 text-[16px] leading-normal outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
        />
      </label>

      <div className="mt-3 space-y-2">
        {short > 0 || fresh > 0 ? (
          <p className="num text-[13px] leading-normal text-ink-dim">
            {short > 0 ? <span className="font-semibold text-red-700">{short} ခု လိုနေ</span> : null}
            {short > 0 && fresh > 0 ? " · " : ""}
            {fresh > 0 ? `ပစ္စည်းအသစ် ${fresh} မျိုး ထည့်မယ်` : ""}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13.5px] font-semibold leading-normal text-red-700">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          onClick={submit}
          disabled={!ok || pending}
          aria-busy={pending}
          className="btn-primary inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {pending ? <Spinner /> : <Svg d="M5 12.5l4.5 4.5L19 7.5" />}
          {pending ? "လက်ခံနေပါတယ်…" : "လက်ခံမယ်"}
        </button>
      </div>
    </section>
  );
}

/** Two-step cancel for the sender; the stock goes back on this shop. */
export function CancelButton({ id }: { id: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setPending(true);
    setError(null);
    const res = await cancelTransfer(id);
    if (res.ok) {
      router.refresh();
      return;
    }
    setError(res.error);
    setPending(false);
  };

  if (!ask)
    return (
      <button type="button" onClick={() => setAsk(true)} className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50">
        <Svg d="M6 6l12 12M18 6L6 18" />
        ပယ်ဖျက်မယ်
      </button>
    );
  return (
    <div role="alertdialog" aria-labelledby="cancel-q" className="rounded-2xl bg-red-50 p-4 ring-1 ring-red-100">
      <p id="cancel-q" className="text-[14px] font-semibold leading-normal text-red-800">
        ဒီလွှဲစာကို ပယ်မလား? ပစ္စည်းတွေ ဒီဆိုင် လက်ကျန်ထဲ ပြန်ဝင်မယ်။
      </p>
      {error ? <p className="mt-1 text-[13px] font-semibold text-red-700">{error}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={run}
          disabled={pending}
          aria-busy={pending}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-red-600 px-5 text-[14px] font-semibold text-white hover:bg-red-700 disabled:opacity-60"
        >
          {pending ? <Spinner /> : null}
          {pending ? "ပယ်နေပါတယ်…" : "ဟုတ်ကဲ့၊ ပယ်မယ်"}
        </button>
        <button type="button" onClick={() => setAsk(false)} disabled={pending} className="inline-flex h-11 items-center rounded-full px-4 text-[14px] font-semibold text-ink-dim hover:bg-white">
          မပယ်တော့ဘူး
        </button>
      </div>
    </div>
  );
}
