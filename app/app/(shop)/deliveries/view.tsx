"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { MoneyText, useMoney } from "@/app/_components/money";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Pagination } from "@/app/_components/ui/pagination";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { Spinner } from "@/app/_components/ui/spinner";
import type { DeliveryLine, DeliveryStatus, FeeBy } from "@/lib/db/schema";
import type { DeliveryPrefill, DeliveryRow, DeliveryTab, OrderPick } from "@/lib/deliveries-data";
import { findOrders, orderForDelivery, saveDelivery, setDeliveryStatus, settleCod } from "./actions";

/* ---------- labels ---------- */

const STATUS: Record<DeliveryStatus, { label: string; chip: string; icon: string }> = {
  pending: { label: "ပို့ရန်", chip: "bg-amber-50 text-amber-900 ring-amber-200", icon: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8" },
  sent: { label: "လမ်းမှာ", chip: "bg-sky-50 text-sky-900 ring-sky-200", icon: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" },
  delivered: { label: "ရောက်ပြီ", chip: "bg-emerald-50 text-emerald-900 ring-emerald-200", icon: "M5 12.5l4.5 4.5L19 7.5" },
  returned: { label: "ပြန်လာ", chip: "bg-red-50 text-red-800 ring-red-200", icon: "M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3" },
  cancelled: { label: "ပယ်ဖျက်", chip: "bg-[#f1eef0] text-ink-dim ring-black/10", icon: "M6 6l12 12M18 6L6 18" },
};

const TABS: { key: DeliveryTab; label: string }[] = [
  { key: "open", label: "ပို့ဆဲ" },
  { key: "pending", label: "ပို့ရန်" },
  { key: "sent", label: "လမ်းမှာ" },
  { key: "delivered", label: "ရောက်ပြီ" },
  { key: "returned", label: "ပြန်လာ" },
  { key: "all", label: "အားလုံး" },
];

const FEE_OPTIONS: [FeeBy, string][] = [
  ["bill", "ဘေလ်ထဲ ပါပြီး"],
  ["rider", "Rider က ကောက်"],
  ["shop", "ဆိုင်က ကျခံ"],
];
const FEE_LABEL: Record<FeeBy, string> = { bill: "ဘေလ်ထဲ ပါပြီး", rider: "Rider က ကောက်", shop: "ဆိုင်က ကျခံ" };

const COURIER_PRESETS = ["ကိုယ်ပိုင် Rider", "Royal Express", "Ninja Van", "Bee Express", "Myanmar Post"];

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
const receipt = (n: number | null) => (n ? `#${String(n).padStart(5, "0")}` : "ပြေစာ");
/** Digits typed in Myanmar or Latin → number. */
/** Same text the server builds for `items` from the lines. */
const linesText = (lines: DeliveryLine[]) => lines.map((l) => (l.qty > 1 ? `${l.name} ×${l.qty}` : l.name)).join("၊ ");
/** The free-text part of a saved `items` (what follows the product lines). */
const extraOf = (items: string | null, lines: DeliveryLine[]) => {
  if (!items) return "";
  if (!lines.length) return items;
  const head = linesText(lines);
  return items.startsWith(head) ? items.slice(head.length).replace(/^၊\s*/, "") : "";
};

/* ---------- page ---------- */

type Props = {
  tab: DeliveryTab;
  q: string;
  page: number;
  pages: number;
  pageSize: number;
  rows: DeliveryRow[];
  total: number;
  counts: Record<DeliveryStatus, number>;
  codOwed: number;
  codOwedN: number;
  onRoadCod: number;
  couriers: { courier: string; phone: string | null }[];
  prefill: DeliveryPrefill | null;
};

type Edit = { row: DeliveryRow | null; prefill: DeliveryPrefill | null };

export function DeliveriesView({ tab, q, page, pages, pageSize, rows, total, counts, codOwed, codOwedN, onRoadCod, couriers, prefill }: Props) {
  const m = useMoney();
  const router = useRouter();
  const [edit, setEdit] = useState<Edit | null>(prefill ? { row: null, prefill } : null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const open = rows.find((r) => r.id === openId) ?? null;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const href = (p: { tab?: DeliveryTab; page?: number }) => {
    const sp = new URLSearchParams();
    const t = p.tab ?? tab;
    if (t !== "open") sp.set("tab", t);
    if (q) sp.set("q", q);
    if ((p.page ?? 1) > 1) sp.set("page", String(p.page));
    const s = sp.toString();
    return s ? `/app/deliveries?${s}` : "/app/deliveries";
  };
  const tabCount = (t: DeliveryTab) =>
    t === "open" ? counts.pending + counts.sent : t === "all" ? Object.values(counts).reduce((a, b) => a + b, 0) : counts[t as DeliveryStatus];

  const closeEdit = () => {
    setEdit(null);
    if (prefill) router.replace(href({}), { scroll: false });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-[1.5] sm:text-[24px]">ပို့ဆောင်မှု</h1>
          <p className="text-[13px] leading-[1.6] text-ink-dim">ဘာပို့လဲ၊ ဘယ်သူ့ကို အပ်လဲ၊ ရောက်ပြီလား — တစ်နေရာတည်းမှာ</p>
        </div>
        <button type="button" onClick={() => setEdit({ row: null, prefill: null })} className="btn-primary inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M12 5v14M5 12h14" />
          </svg>
          ပို့ဆောင်မှု ထည့်မယ်
        </button>
      </div>

      {/* stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="ပို့ရန် ကျန်" value={`${counts.pending}`} unit="ထုပ်" sub="ထုပ်ပြီး courier မအပ်ရသေး" tone="amber" />
        <Stat label="လမ်းမှာ" value={`${counts.sent}`} unit="ထုပ်" sub={onRoadCod ? `ကောက်ရမယ့် COD ${m.amt(onRoadCod)}` : "COD မရှိ"} tone="sky" />
        <Stat label="COD courier ဆီမှာ" value={m.fmt(codOwed)} unit={m.unit} sub={codOwedN ? `ရောက်ပြီး ငွေမအပ်ရသေး ${codOwedN} ထုပ်` : "အကုန် ရပြီ"} tone="pink" />
      </div>

      {/* tabs + search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <nav aria-label="အခြေအနေ" className="-mx-1 overflow-x-auto px-1 lg:flex-1">
          <ul className="flex w-max gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.06]">
            {TABS.map((t) => {
              const on = t.key === tab;
              return (
                <li key={t.key}>
                  <Link
                    href={href({ tab: t.key })}
                    scroll={false}
                    aria-current={on ? "page" : undefined}
                    className={`flex h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-[14px] font-semibold transition-colors ${on ? "bg-[#141012] text-white" : "text-ink-dim hover:bg-[#f6f4f5] hover:text-[#141012]"}`}
                  >
                    {t.label}
                    <span className={`num rounded-full px-1.5 text-[12px] ${on ? "bg-white/20" : "bg-[#f1eef0]"}`}>{tabCount(t.key)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <form action="/app/deliveries" className="relative lg:w-[320px]" role="search">
          {tab !== "open" ? <input type="hidden" name="tab" value={tab} /> : null}
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-dim" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" />
          </svg>
          <input
            name="q"
            defaultValue={q}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="ရှာမယ်"
            placeholder="နာမည်၊ ဖုန်း၊ Tracking၊ courier…"
            className="h-12 w-full rounded-2xl bg-white pl-11 pr-4 text-[16px] outline-none ring-1 ring-black/[.08] focus:ring-2 focus:ring-pink-400"
          />
        </form>
      </div>

      {/* list */}
      {rows.length ? (
        <ul id="deliveries" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <li key={r.id}>
              <RowCard r={r} onOpen={() => setOpenId(r.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <section className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
          <Icon3D name="truck" size={56} />
          <h2 className="mt-3 text-[17px] leading-[1.6]">{q ? `“${q}” နဲ့ ကိုက်တာ မရှိပါ` : tab === "open" ? "ပို့ဆဲ ပစ္စည်း မရှိပါ" : "ဒီအခြေအနေမှာ မရှိပါ"}</h2>
          <p className="mt-1 max-w-md text-[14px] leading-[1.7] text-ink-dim">အော်ဒါ စာမျက်နှာက “ပို့ဆောင်မှု ထည့်မယ်” ကနေ ဒါမှမဟုတ် အပေါ်က ခလုတ်ကနေ ထည့်ပါ။</p>
        </section>
      )}

      <Pagination page={page} pages={pages} total={total} size={pageSize} href={(p) => href({ page: p })} noun="ထုပ်" />

      {open ? (
        <DetailSheet
          r={open}
          onClose={() => setOpenId(null)}
          onEdit={() => {
            setEdit({ row: open, prefill: null });
            setOpenId(null);
          }}
          onDone={(msg) => msg && setToast(msg)}
        />
      ) : null}
      {edit ? (
        <EditSheet
          edit={edit}
          couriers={couriers}
          onClose={closeEdit}
          onSaved={(msg) => {
            closeEdit();
            setToast(msg);
          }}
        />
      ) : null}

      {toast ? (
        <p role="status" className="rise-in fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] mx-auto max-w-sm rounded-2xl bg-[#141012] px-4 py-3 text-center text-[14px] font-semibold text-white shadow-lg">
          {toast}
        </p>
      ) : null}
    </div>
  );
}

function Stat({ label, value, unit, sub, tone }: { label: string; value: string; unit: string; sub: string; tone: "amber" | "sky" | "pink" }) {
  const bar = tone === "amber" ? "bg-amber-400" : tone === "sky" ? "bg-sky-500" : "bg-pink-500";
  return (
    <div className="relative overflow-hidden rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5">
      <span aria-hidden className={`absolute inset-y-4 left-0 w-1 rounded-r-full ${bar}`} />
      <p className="text-[13px] font-semibold leading-[1.6] text-ink-dim">{label}</p>
      <p className="mt-0.5 flex items-baseline gap-1.5">
        <span className="num text-[24px] font-bold leading-tight">{value}</span>
        <span className="text-[13px] text-ink-dim">{unit}</span>
      </p>
      <p className="mt-0.5 text-[12.5px] leading-[1.6] text-ink-dim">{sub}</p>
    </div>
  );
}

function StatusChip({ s }: { s: DeliveryStatus }) {
  const st = STATUS[s];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ring-1 ${st.chip}`}>
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={st.icon} />
      </svg>
      {st.label}
    </span>
  );
}

function RowCard({ r, onOpen }: { r: DeliveryRow; onOpen: () => void }) {
  const m = useMoney();
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex h-full w-full flex-col gap-2 rounded-3xl bg-white p-4 text-left ring-1 ring-black/[.06] transition-shadow hover:shadow-[0_12px_30px_-18px_rgba(28,4,16,.35)] focus-visible:ring-2 focus-visible:ring-pink-400 ${r.status === "cancelled" ? "opacity-60" : ""}`}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block truncate text-[15.5px] font-semibold leading-[1.6]">{r.name}</span>
          {r.phone ? <span className="num block text-[13px] text-ink-dim">{r.phone}</span> : null}
        </span>
        <StatusChip s={r.status} />
      </span>
      {r.items ? <span className="line-clamp-1 text-[13.5px] leading-[1.6]">{r.items}</span> : null}
      {r.address ? <span className="line-clamp-2 text-[13px] leading-[1.6] text-ink-dim">{r.address}</span> : null}
      <span className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-black/[.06] pt-2 text-[12.5px]">
        <span className="min-w-0 truncate text-ink-dim">
          {r.courier ? <span className="font-semibold text-[#141012]">{r.courier}</span> : "courier မသတ်မှတ်ရသေး"}
          {r.trackingNo ? <span className="num"> · {r.trackingNo}</span> : null}
        </span>
        {r.cod ? (
          <span className={`num whitespace-nowrap font-semibold ${r.codSettled ? "text-emerald-700" : ""}`}>
            COD {m.fmt(r.cod)}
            {r.codSettled ? " ✓" : ""}
          </span>
        ) : (
          <span className="whitespace-nowrap text-ink-dim">ငွေချေပြီး</span>
        )}
      </span>
      <span className="num text-[12px] text-ink-dim">
        {when(r.createdAt)}
        {r.saleId ? ` · ${receipt(r.receiptNo)}` : ""}
      </span>
    </button>
  );
}

/* ---------- detail ---------- */

type Act = { key: string; label: string; run: () => Promise<{ ok: boolean; error?: string }>; msg: string; danger?: boolean; confirm?: string };

function DetailSheet({ r, onClose, onEdit, onDone }: { r: DeliveryRow; onClose: () => void; onEdit: () => void; onDone: (msg: string | null) => void }) {
  const m = useMoney();
  const [pending, start] = useTransition();
  const [which, setWhich] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEscape(onClose, pending);

  const go = (a: Act) => {
    if (pending || (a.confirm && !window.confirm(a.confirm))) return;
    setWhich(a.key);
    setError(null);
    start(async () => {
      const res = await a.run();
      if (!res.ok) return setError(res.error ?? "မအောင်မြင်ပါ");
      onDone(a.msg);
    });
  };
  const to = (s: DeliveryStatus) => () => setDeliveryStatus(r.id, s);

  // Main step forward, then smaller side actions, per status.
  const main: Act | null =
    r.status === "pending"
      ? { key: "sent", label: "Courier ကို အပ်လိုက်ပြီ", run: to("sent"), msg: "လမ်းမှာ — courier ဆီ ရောက်ပြီ" }
      : r.status === "sent"
        ? { key: "delivered", label: "ရောက်ပြီ", run: to("delivered"), msg: "ရောက်ပြီ ✓" }
        : r.status === "delivered" && r.cod && !r.codSettled
          ? { key: "cod", label: `COD ${m.amt(r.cod)} ရပြီ`, run: () => settleCod(r.id, true), msg: "COD ငွေ ရပြီ ✓" }
          : r.status === "returned"
            ? { key: "retry", label: "ပြန်ပို့မယ်", run: to("pending"), msg: "ပို့ရန် စာရင်းထဲ ပြန်ထည့်ပြီ" }
            : r.status === "cancelled"
              ? { key: "reopen", label: "ပြန်ဖွင့်မယ်", run: to("pending"), msg: "ပို့ရန် စာရင်းထဲ ပြန်ထည့်ပြီ" }
              : null;
  const side: Act[] =
    r.status === "pending"
      ? [{ key: "x", label: "ပယ်ဖျက်", run: to("cancelled"), msg: "ပယ်ဖျက်ပြီ", danger: true, confirm: "ဒီပို့ဆောင်မှုကို ပယ်ဖျက်မလား?" }]
      : r.status === "sent"
        ? [
            { key: "ret", label: "မရောက် · ပြန်လာ", run: to("returned"), msg: "ပြန်လာ စာရင်းထဲ ရွှေ့ပြီ", danger: true },
            { key: "back", label: "ပို့ရန် ပြန်ထား", run: to("pending"), msg: "ပို့ရန် ပြန်ထားပြီ" },
          ]
        : r.status === "delivered"
          ? [
              ...(r.codSettled ? [{ key: "uncod", label: "COD မရသေး ပြန်ထား", run: () => settleCod(r.id, false), msg: "COD မရသေး ပြန်ထားပြီ" }] : []),
              { key: "back", label: "လမ်းမှာ ပြန်ထား", run: to("sent"), msg: "လမ်းမှာ ပြန်ထားပြီ" },
            ]
          : r.status === "returned"
            ? [{ key: "x", label: "ပယ်ဖျက်", run: to("cancelled"), msg: "ပယ်ဖျက်ပြီ", danger: true, confirm: "ဒီပို့ဆောင်မှုကို ပယ်ဖျက်မလား?" }]
            : [];

  return (
    <Sheet title={r.name} onClose={onClose} pending={pending}>
      <div className="space-y-4 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip s={r.status} />
          {r.cod ? (
            <span className={`num rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ring-1 ${r.codSettled ? "bg-emerald-50 text-emerald-900 ring-emerald-200" : "bg-[#f6f4f5] ring-black/10"}`}>
              COD {m.fmt(r.cod)} {r.codSettled ? "· ငွေရပြီ ✓" : ""}
            </span>
          ) : (
            <span className="rounded-full bg-[#f6f4f5] px-2.5 py-0.5 text-[12.5px] font-semibold ring-1 ring-black/10">ငွေချေပြီး</span>
          )}
        </div>

        <dl className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-[14px] leading-[1.6]">
          {r.phone ? (
            <>
              <dt className="text-ink-dim">ဖုန်း</dt>
              <dd>
                <a href={`tel:${r.phone}`} className="num inline-flex min-h-11 items-center font-semibold text-pink-700 underline -my-2.5">
                  {r.phone}
                </a>
              </dd>
            </>
          ) : null}
          <dt className="text-ink-dim">လိပ်စာ</dt>
          <dd className="whitespace-pre-line break-words">{r.address || "—"}</dd>
          <dt className="text-ink-dim">ပစ္စည်း</dt>
          <dd className="min-w-0 break-words">
            {r.lines.length ? (
              <ul className="space-y-1">
                {r.lines.map((l, i) => (
                  <li key={i} className="flex items-baseline gap-2">
                    {l.itemId ? (
                      <Link href={`/app/products/${l.itemId}`} className="inline-flex min-h-11 items-center font-semibold text-pink-700 underline -my-2.5">
                        {l.name}
                      </Link>
                    ) : (
                      <span className="font-semibold">{l.name}</span>
                    )}
                    <span className="num whitespace-nowrap text-ink-dim">
                      × {l.qty}
                      {l.unit ? ` ${l.unit}` : ""}
                    </span>
                  </li>
                ))}
                {extraOf(r.items, r.lines) ? <li className="text-ink-dim">+ {extraOf(r.items, r.lines)}</li> : null}
              </ul>
            ) : (
              <span className="whitespace-pre-line">{r.items || "—"}</span>
            )}
          </dd>
          <dt className="text-ink-dim">အပ်လိုက်သူ</dt>
          <dd className="break-words">
            <span className="font-semibold">{r.courier || "—"}</span>
            {r.courierPhone ? (
              <a href={`tel:${r.courierPhone}`} className="num ml-2 text-pink-700 underline">
                {r.courierPhone}
              </a>
            ) : null}
          </dd>
          {r.trackingNo ? (
            <>
              <dt className="text-ink-dim">Tracking</dt>
              <dd className="num break-all font-semibold">{r.trackingNo}</dd>
            </>
          ) : null}
          {r.fee ? (
            <>
              <dt className="text-ink-dim">ပို့ခ</dt>
              <dd className="num">
                {m.amt(r.fee)} <span className="text-ink-dim">· {FEE_LABEL[r.feeBy]}</span>
                {r.feeBy === "bill" && r.billFee !== null && r.billFee !== r.fee ? (
                  <span className="mt-0.5 block text-[12.5px] font-semibold text-amber-800">ဘေလ်မှာ {m.amt(r.billFee)}ပဲ ပါတယ်</span>
                ) : null}
              </dd>
            </>
          ) : null}
          {r.saleId ? (
            <>
              <dt className="text-ink-dim">အော်ဒါ</dt>
              <dd>
                <Link href={`/app/orders/${r.saleId}`} className="num inline-flex min-h-11 items-center font-semibold text-pink-700 underline -my-2.5">
                  {receipt(r.receiptNo)} ကြည့်မယ်
                </Link>
              </dd>
            </>
          ) : null}
          {r.note ? (
            <>
              <dt className="text-ink-dim">မှတ်ချက်</dt>
              <dd className="whitespace-pre-line break-words">{r.note}</dd>
            </>
          ) : null}
        </dl>

        {/* history */}
        {r.history.length ? (
          <section aria-label="မှတ်တမ်း">
            <h3 className="mb-2 text-[13.5px] font-semibold text-ink-dim">မှတ်တမ်း</h3>
            <ol className="space-y-2 border-l-2 border-black/[.08] pl-4">
              {[...r.history].reverse().map((h, i) => (
                <li key={i} className="relative text-[13.5px] leading-[1.6]">
                  <span aria-hidden className={`absolute -left-[21px] top-[7px] h-2.5 w-2.5 rounded-full ring-2 ring-white ${i === 0 ? "bg-pink-500" : "bg-[#cfc8cb]"}`} />
                  <span className="font-semibold">{h.s === "cod" ? "COD ငွေ ရပြီ" : STATUS[h.s].label}</span>
                  <span className="num text-ink-dim"> · {when(h.at)}</span>
                  <span className="text-ink-dim"> · {h.by}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
            {error}
          </p>
        ) : null}
      </div>

      <div className="sticky bottom-0 mt-auto space-y-2 border-t border-black/[.06] bg-white px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        {main ? (
          <button
            type="button"
            onClick={() => go(main)}
            disabled={pending}
            aria-busy={pending && which === main.key}
            className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:opacity-80"
          >
            {pending && which === main.key ? <Spinner className="h-5 w-5" /> : null}
            {main.label}
          </button>
        ) : null}
        <div className={`grid gap-2 ${side.length + 1 + (r.saleId ? 1 : 0) >= 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
          <button type="button" onClick={onEdit} disabled={pending} className="h-12 rounded-xl text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
            ပြင်မယ်
          </button>
          {r.saleId ? (
            <a href={`/app/print/${r.saleId}?doc=label`} target="_blank" rel="noopener" className="flex h-12 items-center justify-center rounded-xl text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
              Label ထုတ်မယ်
            </a>
          ) : null}
          {side.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={() => go(a)}
              disabled={pending}
              aria-busy={pending && which === a.key}
              className={`inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2 text-[14px] font-semibold ring-1 disabled:opacity-70 ${a.danger ? "text-red-700 ring-red-200 hover:bg-red-50" : "ring-black/10 hover:bg-[#f6f4f5]"}`}
            >
              {pending && which === a.key ? <Spinner className="h-4 w-4" /> : null}
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- add / edit ---------- */

/** The order a delivery is made from, as the form holds it. */
type Order = { saleId: string; receiptNo: number | null; customer: string | null; total: number | null; lines: DeliveryLine[] };

function EditSheet({ edit, couriers, onClose, onSaved }: { edit: Edit; couriers: Props["couriers"]; onClose: () => void; onSaved: (msg: string) => void }) {
  const m = useMoney();
  const r = edit.row;
  const p = edit.prefill;
  const [order, setOrder] = useState<Order | null>(
    r?.saleId ? { saleId: r.saleId, receiptNo: r.receiptNo, customer: null, total: null, lines: r.lines } : p ? { saleId: p.saleId, receiptNo: p.receiptNo, customer: p.name || null, total: null, lines: p.lines } : null,
  );
  const [customerId, setCustomerId] = useState(r?.customerId ?? p?.customerId ?? null);
  const [name, setName] = useState(r?.name ?? p?.name ?? "");
  const [phone, setPhone] = useState(r?.phone ?? p?.phone ?? "");
  const [address, setAddress] = useState(r?.address ?? p?.address ?? "");
  const [items, setItems] = useState(r ? extraOf(r.items, r.lines) : "");
  const [courier, setCourier] = useState(r?.courier ?? "");
  const [courierPhone, setCourierPhone] = useState(r?.courierPhone ?? "");
  const [trackingNo, setTrackingNo] = useState(r?.trackingNo ?? "");
  const [cod, setCod] = useState(r?.cod ?? p?.cod ?? 0);
  const [fee, setFee] = useState(r?.fee ?? p?.billFee ?? 0);
  const [feeBy, setFeeBy] = useState<FeeBy>(r?.feeBy ?? (p?.billFee ? "bill" : "rider"));
  /** Delivery fee already on the bill (null = unknown / no bill). */
  const [billFee, setBillFee] = useState<number | null>(r ? r.billFee : (p?.billFee ?? null));
  /** COD without a rider-collected fee: what is unpaid on the bill. */
  const [baseCod, setBaseCod] = useState(r ? (r.feeBy === "rider" ? Math.max(0, r.cod - r.fee) : r.cod) : (p?.cod ?? 0));
  /** Keep COD in step: a fee the rider collects is added on top of what the bill still owes. */
  const restate = (f: number, by: FeeBy, base = baseCod) => setCod(base + (by === "rider" ? f : 0));
  const [note, setNote] = useState(r?.note ?? "");
  const [sentNow, setSentNow] = useState(false);
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  const [loadingOrder, startOrder] = useTransition();
  useEscape(onClose, pending);

  // Couriers this shop used recently first, then the common ones.
  const byName = new Map<string, string | null>(couriers.map((c) => [c.courier, c.phone]));
  for (const c of COURIER_PRESETS) if (!byName.has(c)) byName.set(c, null);
  const known = [...byName.entries()].map(([c, ph]) => ({ name: c, phone: ph })).slice(0, 8);
  // "အခြား" = a courier not in the buttons; it opens a box to type the name.
  const [other, setOther] = useState(() => !!r?.courier && !known.some((c) => c.name === r.courier));

  /** Choosing an order fills in who it goes to, what is in it and the cash to collect. */
  function pickOrder(o: OrderPick) {
    setError(null);
    setOrder({ saleId: o.id, receiptNo: o.receiptNo, customer: o.customer, total: o.total, lines: [] });
    startOrder(async () => {
      const full = await orderForDelivery(o.id);
      if (!full) return setError({ msg: "ဒီအော်ဒါကို ဖွင့်မရပါ။", field: "sale" });
      setOrder({ saleId: full.saleId, receiptNo: full.receiptNo, customer: o.customer, total: o.total, lines: full.lines });
      setCustomerId(full.customerId);
      if (full.name) setName(full.name);
      if (full.phone) setPhone(full.phone);
      if (full.address) setAddress(full.address);
      // The bill's own delivery fee wins; without one the rider collects whatever is typed.
      const by: FeeBy = full.billFee ? "bill" : feeBy === "bill" ? "rider" : feeBy;
      const f = full.billFee || fee;
      setBillFee(full.billFee);
      setBaseCod(full.cod);
      setFeeBy(by);
      setFee(f);
      restate(f, by, full.cod);
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending || loadingOrder) return;
    if (!order) return setError({ msg: "ဘယ်အော်ဒါကို ပို့မလဲ — အော်ဒါ ရွေးပါ။", field: "sale" });
    setError(null);
    start(async () => {
      const res = await saveDelivery({
        id: r?.id ?? null,
        saleId: order.saleId,
        customerId,
        name,
        phone,
        address,
        items,
        courier,
        courierPhone,
        trackingNo,
        cod,
        fee,
        feeBy,
        note,
        sentNow,
      });
      if (!res.ok) return setError({ msg: res.error, field: res.field });
      onSaved(r ? "ပြင်ပြီးပါပြီ" : sentNow ? "ထည့်ပြီး — လမ်းမှာ" : "ထည့်ပြီး — ပို့ရန် စာရင်းထဲမှာ");
    });
  }

  const field = "h-12 w-full rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-red-400";
  const area = "w-full resize-none rounded-xl bg-[#f6f4f5] px-3 py-2.5 text-[16px] leading-[1.6] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400";
  const label = "mb-1.5 block text-[13.5px] font-semibold";
  const opt = <span className="font-normal text-ink-dim">(မထည့်လည်း ရ)</span>;
  const chip =
    "h-11 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 transition-colors hover:bg-[#f6f4f5] aria-pressed:bg-[#141012] aria-pressed:text-white aria-pressed:ring-[#141012] motion-reduce:transition-none";

  return (
    <Sheet title={r ? "ပို့ဆောင်မှု ပြင်မယ်" : "ပို့ဆောင်မှု အသစ်"} onClose={onClose} pending={pending} form onSubmit={submit} wide>
      <div className="space-y-5 px-5 py-4">
        {/* 1. the order */}
        <fieldset className="space-y-3">
          <legend className="mb-2 text-[14px] font-bold">ဘယ်အော်ဒါကို ပို့မလဲ</legend>
          {order ? (
            <div className="rounded-2xl bg-pink-50/60 p-3 ring-1 ring-pink-200/70">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1">
                  <span className="num block text-[15px] font-bold">{receipt(order.receiptNo)}</span>
                  {order.customer || order.total != null ? (
                    <span className="block truncate text-[13px] text-ink-dim">
                      {order.customer ?? "လမ်းသွား ဖောက်သည်"}
                      {order.total != null ? <span className="num"> · {m.amt(order.total)}</span> : null}
                    </span>
                  ) : null}
                </span>
                <Link href={`/app/orders/${order.saleId}`} target="_blank" className="inline-flex h-11 items-center whitespace-nowrap px-2 text-[13.5px] font-semibold text-pink-700 underline">
                  ကြည့်မယ်
                </Link>
                <button type="button" onClick={() => setOrder(null)} disabled={pending} className="h-11 whitespace-nowrap rounded-xl bg-white px-3.5 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
                  ပြောင်းမယ်
                </button>
              </div>
              <div className="mt-2 border-t border-pink-200/70 pt-2" aria-busy={loadingOrder}>
                {loadingOrder ? (
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-3/4 rounded-md" />
                    <Skeleton className="h-5 w-1/2 rounded-md" />
                  </div>
                ) : order.lines.length ? (
                  <ul className="space-y-0.5 text-[14px] leading-[1.6]" aria-label="အော်ဒါထဲက ပစ္စည်း">
                    {order.lines.map((l, i) => (
                      <li key={i} className="flex items-baseline gap-2">
                        <span className="min-w-0 flex-1 break-words">{l.name}</span>
                        <span className="num shrink-0 whitespace-nowrap font-semibold">
                          × {l.qty}
                          {l.unit ? ` ${l.unit}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13.5px] text-ink-dim">ပစ္စည်း မရှိပါ</p>
                )}
              </div>
            </div>
          ) : (
            <OrderPicker onPick={pickOrder} invalid={error?.field === "sale"} field={field} />
          )}
          <label className="block">
            <span className={label}>တခြား ထည့်ပို့မယ့်ဟာ {opt}</span>
            <input value={items} onChange={(e) => setItems(e.target.value)} autoComplete="off" placeholder="ဥပမာ — လက်ဆောင်ထုပ်၊ ကတ်ပြား" className={field} />
          </label>
        </fieldset>

        {/* 2. the recipient */}
        <fieldset className="space-y-3">
          <legend className="mb-2 text-[14px] font-bold">လက်ခံသူ</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={label}>နာမည်</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" placeholder="ဥပမာ — မမြတ်" aria-invalid={error?.field === "name"} className={field} />
            </label>
            <label className="block">
              <span className={label}>ဖုန်း</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="off" placeholder="09…" aria-invalid={error?.field === "phone"} className={`num ${field}`} />
            </label>
          </div>
          <label className="block">
            <span className={label}>လိပ်စာ</span>
            <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} placeholder="အမှတ်၊ လမ်း၊ ရပ်ကွက်၊ မြို့နယ်၊ မြို့" className={area} />
          </label>
        </fieldset>

        {/* 3. who takes it */}
        <fieldset className="space-y-3">
          <legend className="mb-2 text-[14px] font-bold">
            ဘယ်သူ့ကို အပ်လဲ <span className="font-normal text-ink-dim">(အကုန် မထည့်လည်း ရ)</span>
          </legend>
          <div>
            <span id="courier-label" className={label}>
              Courier / Rider နာမည် {opt}
            </span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="courier-label">
              {known.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  aria-pressed={!other && courier === c.name}
                  onClick={() => {
                    setOther(false);
                    // Tap the chosen one again to clear it — the courier is optional.
                    if (courier === c.name) return setCourier("");
                    setCourier(c.name);
                    if (c.phone && !courierPhone) setCourierPhone(c.phone);
                  }}
                  className={chip}
                >
                  {c.name}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={other}
                aria-expanded={other}
                aria-controls="courier-other"
                onClick={() => {
                  if (other) {
                    setOther(false);
                    setCourier("");
                  } else {
                    setOther(true);
                    if (known.some((c) => c.name === courier)) setCourier("");
                  }
                }}
                className={`${chip} inline-flex items-center gap-1.5`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                  <path d="M12 5v14M5 12h14" />
                </svg>
                အခြား
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {other ? (
              <label className="block">
                <span className={label}>နာမည် ရိုက်ထည့်ပါ</span>
                <input id="courier-other" value={courier} onChange={(e) => setCourier(e.target.value)} autoFocus autoComplete="off" placeholder="ဥပမာ — ကိုအောင် (Rider)" className={field} />
              </label>
            ) : null}
            <label className={`block ${other ? "" : "sm:col-span-2"}`}>
              <span className={label}>သူ့ဖုန်း {opt}</span>
              <input value={courierPhone} onChange={(e) => setCourierPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="off" placeholder="09…" className={`num ${field}`} />
            </label>
          </div>
          <label className="block">
            <span className={label}>Tracking / Waybill နံပါတ် {opt}</span>
            <input value={trackingNo} onChange={(e) => setTrackingNo(e.target.value)} autoComplete="off" autoCapitalize="characters" placeholder="ဥပမာ — RX-2026-00123" className={`num ${field}`} />
          </label>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-2 text-[14px] font-bold">ပို့ခ နဲ့ COD</legend>
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#f6f4f5] p-1" role="radiogroup" aria-label="ပို့ခ ဘယ်သူ ပေးလဲ">
            {FEE_OPTIONS.map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={feeBy === k}
                onClick={() => {
                  const f = k === "bill" && billFee ? billFee : fee;
                  setFeeBy(k);
                  if (k === "bill" && billFee) setFee(billFee);
                  restate(f, k);
                }}
                className="min-h-11 rounded-xl px-1 py-1.5 text-[13.5px] font-semibold leading-[1.5] text-ink-dim aria-checked:bg-white aria-checked:text-[#141012] aria-checked:shadow-sm"
              >
                {l}
              </button>
            ))}
          </div>
          <FeeHint feeBy={feeBy} fee={fee} billFee={billFee} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={label}>ပို့ခ {opt}</span>
              <MoneyText
                value={fee}
                onValue={(v) => {
                  setFee(v);
                  restate(v, feeBy);
                }}
                blankZero
                autoComplete="off"
                placeholder="0"
                className={`num ${field}`}
              />
            </label>
            <label className="block">
              <span className={label}>COD — ကောက်ရမယ့်ငွေ</span>
              <MoneyText
                value={cod}
                onValue={setCod}
                blankZero
                autoComplete="off"
                placeholder="0 = ငွေချေပြီး"
                className={`num ${field}`}
              />
            </label>
          </div>
        </fieldset>

        <label className="block">
          <span className={label}>မှတ်ချက် {opt}</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="ဥပမာ — ညနေ ၅ နာရီနောက် ပို့ပါ၊ ကျိုးလွယ်" className={area} />
        </label>

        {!r ? (
          <button type="button" role="switch" aria-checked={sentNow} onClick={() => setSentNow(!sentNow)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl bg-[#f6f4f5] px-4 text-left">
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold leading-[1.6]">Courier ကို အပ်ပြီးပြီ</span>
              <span className="block text-[12.5px] leading-[1.6] text-ink-dim">ဖွင့်ရင် “လမ်းမှာ” နဲ့ စမယ်၊ ပိတ်ရင် “ပို့ရန်”</span>
            </span>
            <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors motion-reduce:transition-none ${sentNow ? "bg-pink-600" : "bg-[#d9d4d6]"}`}>
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${sentNow ? "left-[22px]" : "left-0.5"}`} />
            </span>
          </button>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
            {error.msg}
          </p>
        ) : null}
      </div>
      <div className="sticky bottom-0 mt-auto border-t border-black/[.06] bg-white px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:cursor-wait disabled:opacity-80"
        >
          {pending ? <Spinner className="h-5 w-5" /> : null}
          {pending ? "သိမ်းနေပါတယ်…" : "သိမ်းမယ်"}
        </button>
      </div>
    </Sheet>
  );
}

/* ---------- shared sheet ---------- */

function useEscape(onClose: () => void, pending: boolean) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);
}

function Sheet({
  title,
  onClose,
  pending,
  children,
  form,
  onSubmit,
  wide,
}: {
  title: string;
  onClose: () => void;
  pending: boolean;
  children: React.ReactNode;
  form?: boolean;
  onSubmit?: (e: React.FormEvent) => void;
  wide?: boolean;
}) {
  const Box = form ? "form" : "div";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <Box onSubmit={onSubmit} className={`rise-in relative flex max-h-[94svh] w-full flex-col rounded-t-[28px] bg-white sm:rounded-[28px] ${wide ? "sm:max-w-[600px]" : "sm:max-w-[480px]"}`}>
        <div className="flex items-center gap-2 border-b border-black/[.06] px-5 py-3">
          <h2 className="min-w-0 flex-1 truncate text-[17px] leading-[1.6]">{title}</h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f6f4f5]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </Box>
    </div>
  );
}

/* ---------- dropdown search ---------- */

/**
 * A text box with a dropdown list under it (ARIA combobox). Arrow keys move,
 * Enter picks, Escape closes the list (not the sheet). Options keep focus in
 * the box so the phone keyboard stays up.
 */
function DropdownSearch<T>({
  value,
  onInput,
  options,
  keyOf,
  render,
  onPick,
  loading,
  empty,
  header,
  inputLabel,
  placeholder,
  invalid,
  field,
  autoFocus,
}: {
  value: string;
  onInput: (v: string) => void;
  options: T[];
  keyOf: (o: T) => string;
  render: (o: T, active: boolean) => React.ReactNode;
  onPick: (o: T) => void;
  loading?: boolean;
  empty?: React.ReactNode;
  header?: React.ReactNode;
  inputLabel: string;
  placeholder: string;
  invalid?: boolean;
  field: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const at = Math.min(active, Math.max(0, options.length - 1));
  const pick = (o: T) => {
    onPick(o);
    setOpen(false);
  };

  return (
    <div className="relative">
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-6 h-5 w-5 -translate-y-1/2 text-ink-dim" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => {
          onInput(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, options.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && open && options[at]) {
            e.preventDefault();
            pick(options[at]);
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
        role="combobox"
        aria-label={inputLabel}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && options[at] ? `${id}-${at}` : undefined}
        aria-invalid={invalid}
        autoComplete="off"
        enterKeyHint="search"
        autoFocus={autoFocus}
        placeholder={placeholder}
        className={`${field} pl-10`}
      />
      {open ? (
        <div
          className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-[min(360px,50svh)] overflow-y-auto overscroll-contain rounded-2xl bg-white py-1 shadow-[0_12px_32px_-8px_rgba(20,16,18,.28)] ring-1 ring-black/[.08]"
          onMouseDown={(e) => e.preventDefault()}
        >
          {header}
          <ul id={`${id}-list`} role="listbox" aria-label={inputLabel} aria-busy={loading}>
            {loading && !options.length
              ? [0, 1, 2].map((i) => (
                  <li key={i} className="flex items-center gap-3 px-3 py-2.5" aria-hidden>
                    <span className="flex-1 space-y-1.5">
                      <Skeleton className="h-4 w-2/3 rounded-md" />
                      <Skeleton className="h-3.5 w-1/2 rounded-md" />
                    </span>
                    <Skeleton className="h-4 w-14 rounded-md" />
                  </li>
                ))
              : options.map((o, i) => (
                  <li
                    key={keyOf(o)}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === at}
                    onClick={() => pick(o)}
                    onMouseEnter={() => setActive(i)}
                    className={`cursor-pointer px-3 py-2 ${i === at ? "bg-[#f6f4f5]" : ""}`}
                  >
                    {render(o, i === at)}
                  </li>
                ))}
            {!loading && !options.length && empty ? <li className="px-4 py-3 text-[14px] leading-[1.6] text-ink-dim">{empty}</li> : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** Search the shop's orders by receipt no., customer, phone or item. */
function OrderPicker({ onPick, invalid, field }: { onPick: (o: OrderPick) => void; invalid?: boolean; field: string }) {
  const m = useMoney();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; rows: OrderPick[] } | null>(null);
  const [loading, startLoad] = useTransition();

  // Search as they type (debounced); the first load shows the latest orders.
  useEffect(() => {
    const t = setTimeout(
      () =>
        startLoad(async () => {
          const rows = await findOrders(q);
          setFound({ q, rows });
        }),
      found ? 250 : 0,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const rows = found?.rows ?? [];
  return (
    <DropdownSearch
      value={q}
      onInput={setQ}
      options={rows}
      keyOf={(o) => o.id}
      onPick={onPick}
      loading={loading || !found}
      inputLabel="အော်ဒါ ရှာမယ်"
      placeholder="ပြေစာ နံပါတ်၊ ဝယ်သူ၊ ဖုန်း၊ ပစ္စည်း…"
      invalid={invalid}
      field={field}
      autoFocus
      header={!q.trim() && rows.length ? <p className="px-3 pb-1 pt-1.5 text-[12.5px] font-semibold text-ink-dim">နောက်ဆုံး အော်ဒါများ</p> : null}
      empty={q.trim() ? `“${q.trim()}” နဲ့ ကိုက်တဲ့ အော်ဒါ မရှိပါ` : "အော်ဒါ မရှိသေးပါ — အရင် ရောင်းပြီးမှ ပို့လို့ ရပါတယ်"}
      render={(o) => (
        <span className="flex items-start gap-3">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="num text-[14.5px] font-bold">{receipt(o.receiptNo)}</span>
              <span className="min-w-0 truncate text-[14px] font-semibold">{o.customer ?? "လမ်းသွား ဖောက်သည်"}</span>
            </span>
            {o.items ? <span className="line-clamp-1 text-[13px] leading-[1.6] text-ink-dim">{o.items}</span> : null}
            {o.sent ? (
              <span className="mt-0.5 inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold text-amber-800">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={STATUS[o.sent].icon} />
                </svg>
                ပို့ဆောင်မှု ရှိပြီး · {STATUS[o.sent].label}
              </span>
            ) : null}
          </span>
          <span className="shrink-0 text-right">
            <span className="num block text-[14px] font-bold">{m.fmt(o.total)}</span>
            <span className="num block text-[12px] text-ink-dim">{when(o.createdAt)}</span>
            {o.due ? <span className="num block text-[12px] font-semibold text-red-700">ကျန် {m.fmt(o.due)}</span> : null}
          </span>
        </span>
      )}
    />
  );
}

/** What the chosen fee option means, and a warning when it disagrees with the bill. */
function FeeHint({ feeBy, fee, billFee }: { feeBy: FeeBy; fee: number; billFee: number | null }) {
  const m = useMoney();
  const warn = feeBy === "bill" && billFee !== null && (billFee === 0 ? fee > 0 : fee !== billFee);
  const text = warn
    ? billFee === 0
      ? "ဒီဘေလ်မှာ ပို့ခ မပါပါ — ငွေရှင်းတုန်း မကောက်ခဲ့ရင် “Rider က ကောက်” ကို ရွေးပါ"
      : `ဘေလ်မှာ ပို့ခ ${m.amt(billFee!)}၊ ဒီမှာ ${m.amt(fee)} — မတူပါ`
    : feeBy === "bill"
      ? "ငွေရှင်းတုန်း ကောက်ပြီးသား — အပိုကုန်ကျစရိတ် ရငွေထဲ ပါပြီ"
      : feeBy === "rider"
        ? "Rider က ဝယ်သူဆီ ကောက်မယ် — COD ထဲ ပေါင်းထားတယ်၊ ဆိုင်ငွေ မဟုတ်"
        : "ဆိုင်က ပေးမယ် — အပိုကုန်ကျစရိတ် page မှာ ကုန်ကျစရိတ်အဖြစ် နုတ်ပြမယ်";
  return (
    <p role={warn ? "alert" : undefined} className={`flex items-start gap-2 rounded-xl px-3 py-2 text-[13px] leading-[1.6] ${warn ? "bg-amber-50 font-semibold text-amber-900" : "bg-[#faf7f8] text-ink-dim"}`}>
      <svg viewBox="0 0 24 24" className="mt-[3px] h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {warn ? <path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /> : <path d="M12 16v-4M12 8h.01M12 22a10 10 0 100-20 10 10 0 000 20z" />}
      </svg>
      {text}
    </p>
  );
}

