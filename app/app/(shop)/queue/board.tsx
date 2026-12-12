"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useMoney } from "@/app/_components/money";
import { Card } from "@/app/_components/ui/card";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Spinner } from "@/app/_components/ui/spinner";
import { moveTicket } from "./actions";

export type BoardTicket = {
  id: string;
  number: number;
  status: "waiting" | "serving" | "ready";
  who: string | null;
  phone: string | null;
  note: string | null;
  lines: { name: string; qty: number; amount: number; minutes: number; service: boolean; staffId: string | null; staff: string | null }[];
  total: number;
  minutes: number;
  /** When it entered its current column (ms). */
  since: number;
};

export type StaffDay = { id: string; name: string; busy: boolean; jobs: number; sales: number; commission: number; tips: number };

const COLUMNS = [
  { id: "waiting", label: "စောင့်နေ", dot: "bg-amber-500", tint: "bg-amber-50 text-amber-900" },
  { id: "serving", label: "လုပ်နေ", dot: "bg-sky-500", tint: "bg-sky-50 text-sky-900" },
  { id: "ready", label: "ပြီးပြီ · ငွေမရှင်းရသေး", dot: "bg-emerald-500", tint: "bg-emerald-50 text-emerald-900" },
] as const;

/* A minute clock: elapsed times tick without a server round trip. */
const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 30_000);
  return () => clearInterval(t);
};
const tick = () => Math.floor(Date.now() / 30_000) * 30_000;

function ago(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60_000));
  if (m < 1) return "အခုလေး";
  if (m < 60) return `${m} မိနစ်`;
  return `${Math.floor(m / 60)} နာရီ ${m % 60} မိနစ်`;
}

export function QueueBoard({ tickets, staff, paidToday, cancelledToday, serverNow }: { tickets: BoardTicket[]; staff: StaffDay[]; paidToday: number; cancelledToday: number; serverNow: number }) {
  const router = useRouter();
  const now = useSyncExternalStore(subscribe, tick, () => serverNow);
  const [tab, setTab] = useState<BoardTicket["status"]>("waiting");

  // Other tills move tickets too: refresh every 20s while the page is visible.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 20_000);
    return () => clearInterval(t);
  }, [router]);

  const by = (s: BoardTicket["status"]) => tickets.filter((t) => t.status === s);
  const waitMin = by("waiting").reduce((s, t) => s + t.minutes, 0);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-snug sm:text-[24px]">တန်းစီ (Queue)</h1>
          <p className="num text-[13px] text-ink-dim">
            ဒီနေ့ ငွေရှင်းပြီး {paidToday} · ပယ်ဖျက် {cancelledToday}
            {waitMin ? ` · စောင့်ချိန် ~${waitMin} မိနစ်` : ""}
          </p>
        </div>
        <Link href="/app/pos" className="btn-primary inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M12 5v14M5 12h14" />
          </svg>
          Ticket အသစ်
        </Link>
      </div>

      {/* staff strip: who is free */}
      {staff.length ? (
        <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" aria-label="ဝန်ထမ်း အခြေအနေ">
          {staff.map((p) => (
            <li key={p.id} className="flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-white pl-2 pr-3.5 text-[13.5px] ring-1 ring-black/[.06]">
              <span className={`grid h-7 w-7 place-items-center rounded-full text-[12px] font-bold ${p.busy ? "bg-sky-100 text-sky-800" : "bg-emerald-100 text-emerald-800"}`} aria-hidden>
                {Array.from(p.name)[0]}
              </span>
              <span className="font-semibold">{p.name}</span>
              <span className={`text-[12px] font-semibold ${p.busy ? "text-sky-700" : "text-emerald-700"}`}>{p.busy ? "● လုပ်နေ" : "○ အားတယ်"}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {/* phone: one column at a time */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.06] md:hidden" role="tablist" aria-label="Queue အဆင့်">
        {COLUMNS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={tab === c.id}
            onClick={() => setTab(c.id)}
            className="flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-[13.5px] font-semibold text-ink-dim aria-selected:bg-[#141012] aria-selected:text-white"
          >
            {c.id === "ready" ? "ပြီးပြီ" : c.label}
            <span className="num rounded-full bg-black/10 px-1.5 text-[12px]">{by(c.id).length}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((c) => {
          const list = by(c.id);
          return (
            <section key={c.id} aria-label={c.label} className={`min-w-0 rounded-3xl bg-[#efeced]/60 p-2.5 sm:p-3 ${tab === c.id ? "" : "hidden md:block"}`}>
              <h2 className="mb-2.5 hidden items-center gap-2 px-1.5 text-[14.5px] md:flex">
                <span className={`h-2.5 w-2.5 rounded-full ${c.dot}`} aria-hidden />
                <span className="truncate">{c.label}</span>
                <span className="num ml-auto rounded-full bg-white px-2 text-[12.5px] font-bold">{list.length}</span>
              </h2>
              {list.length ? (
                <ul className="space-y-2.5">
                  {list.map((t) => (
                    <TicketCard key={t.id} t={t} now={now} tint={c.tint} />
                  ))}
                </ul>
              ) : (
                <div className="grid place-items-center rounded-2xl border border-dashed border-black/10 px-4 py-10 text-center">
                  <Icon3D name={c.id === "waiting" ? "hourglass" : c.id === "serving" ? "scissors" : "check"} size={44} className="opacity-70" />
                  <p className="mt-2 text-[13.5px] text-ink-dim">{c.id === "waiting" ? "စောင့်နေသူ မရှိပါ" : c.id === "serving" ? "လုပ်နေတာ မရှိပါ" : "ငွေရှင်းစရာ မရှိပါ"}</p>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <StaffCommission staff={staff} />
    </div>
  );
}

function TicketCard({ t, now, tint }: { t: BoardTicket; now: number; tint: string }) {
  const m = useMoney();
  const [pending, start] = useTransition();
  const [which, setWhich] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const elapsed = now - t.since;
  const late = t.status === "waiting" ? elapsed > 20 * 60_000 : t.status === "serving" && t.minutes ? elapsed > t.minutes * 60_000 : false;

  const move = (to: "waiting" | "serving" | "ready" | "cancelled") => {
    if (pending) return;
    if (to === "cancelled" && !window.confirm(`Ticket #${t.number} ကို ပယ်ဖျက်မလား?`)) return;
    setWhich(to);
    setError(null);
    start(async () => {
      const r = await moveTicket(t.id, to);
      if (!r.ok) setError(r.error ?? "မအောင်မြင်ပါ");
    });
  };

  const next =
    t.status === "waiting"
      ? { to: "serving" as const, label: "စလုပ်မယ်" }
      : t.status === "serving"
        ? { to: "ready" as const, label: "ပြီးပြီ" }
        : null;
  const back = t.status === "serving" ? ("waiting" as const) : t.status === "ready" ? ("serving" as const) : null;

  return (
    <li className="rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,.04)] ring-1 ring-black/[.05]">
      <div className="flex items-start gap-3">
        <span className={`num grid h-11 min-w-11 place-items-center rounded-xl px-1.5 text-[17px] font-bold ${tint}`}>#{t.number}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{t.who ?? "ဧည့်သည်"}</p>
          <p className={`num text-[12.5px] ${late ? "font-semibold text-red-700" : "text-ink-dim"}`}>
            {ago(elapsed)}
            {t.status === "serving" && t.minutes ? ` / ${t.minutes} မိနစ်` : ""}
            {late ? " · ကြာနေပြီ" : ""}
          </p>
        </div>
        <p className="num shrink-0 text-[15px] font-bold">{m.fmt(t.total)}</p>
      </div>

      <ul className="mt-2.5 space-y-1 border-t border-black/[.05] pt-2.5 text-[13.5px]">
        {t.lines.map((l, i) => (
          <li key={i} className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate">
              {l.name}
              {l.qty > 1 ? <span className="num text-ink-dim"> ×{l.qty}</span> : null}
            </span>
            {l.service || l.staff ? (
              <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold ${l.staff ? "bg-sky-50 text-sky-800" : "bg-amber-50 text-amber-800"}`}>
                {l.staff ?? "ဝန်ထမ်း မရွေးရ"}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {t.note ? <p className="mt-2 rounded-xl bg-[#f6f4f5] px-3 py-2 text-[13px] leading-relaxed text-ink-dim">{t.note}</p> : null}
      {error ? (
        <p role="alert" className="mt-2 text-[13px] font-medium text-red-700">
          {error}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {back ? (
          <IconBtn label="နောက်အဆင့်သို့ ပြန်ရွှေ့" onClick={() => move(back)} busy={pending && which === back} d="M9 14l-5-5 5-5M4 9h11a5 5 0 010 10h-3" />
        ) : null}
        <Link href={`/app/pos?ticket=${t.id}`} aria-label={`Ticket #${t.number} ပြင်မယ်`} title="ပြင်မယ်" className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim ring-1 ring-black/10 hover:bg-[#f6f4f5]">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
          </svg>
        </Link>
        <Link href={`/app/print/ticket/${t.id}?auto=1`} aria-label={`Ticket #${t.number} print ထုတ်မယ်`} title="Print" className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim ring-1 ring-black/10 hover:bg-[#f6f4f5]">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
          </svg>
        </Link>
        <IconBtn label={`Ticket #${t.number} ပယ်ဖျက်မယ်`} onClick={() => move("cancelled")} busy={pending && which === "cancelled"} d="M6 6l12 12M18 6L6 18" danger />
        {next ? (
          <button
            type="button"
            onClick={() => move(next.to)}
            disabled={pending}
            aria-busy={pending && which === next.to}
            className="ml-auto inline-flex h-11 min-w-[6.5rem] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#141012] px-4 text-[14px] font-semibold text-white disabled:opacity-70"
          >
            {pending && which === next.to ? <Spinner className="h-4 w-4" /> : null}
            {next.label}
          </button>
        ) : (
          <Link href={`/app/pos?ticket=${t.id}`} className="btn-primary ml-auto inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold">
            ငွေရှင်းမယ်
          </Link>
        )}
      </div>
    </li>
  );
}

function IconBtn({ label, onClick, busy, d, danger }: { label: string; onClick: () => void; busy: boolean; d: string; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
      aria-label={label}
      title={label}
      className={`grid h-11 w-11 place-items-center rounded-xl ring-1 ring-black/10 disabled:opacity-60 ${danger ? "text-red-600 hover:bg-red-50" : "text-ink-dim hover:bg-[#f6f4f5]"}`}
    >
      {busy ? (
        <Spinner className="h-4 w-4" />
      ) : (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={d} />
        </svg>
      )}
    </button>
  );
}

function StaffCommission({ staff }: { staff: StaffDay[] }) {
  const m = useMoney();
  const total = staff.reduce((s, p) => s + p.commission + p.tips, 0);
  return (
    <Card title="ဒီနေ့ ဝန်ထမ်း commission + tip" icon="money-bag" hint={staff.length ? `စုစုပေါင်း ${m.amt(total)}` : undefined}>
      {!staff.length ? (
        <div className="py-6 text-center">
          <Icon3D name="people" size={56} className="mx-auto" />
          <p className="mt-2 text-[14px] text-ink-dim">
            ဝန်ထမ်း မရှိသေးပါ —{" "}
            <Link href="/app/staff" className="font-semibold text-pink-700 underline">
              ဝန်ထမ်း ထည့်မယ်
            </Link>
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl ring-1 ring-black/[.06]">
          <table className="w-full table-fixed text-[14px]">
            <thead className="bg-[#faf8f9] text-left text-[12.5px] text-ink-dim">
              <tr>
                <th className="w-10 px-3 py-2.5 font-semibold sm:w-14">#</th>
                <th className="px-3 py-2.5 font-semibold">ဝန်ထမ်း</th>
                <th className="hidden w-24 px-3 py-2.5 text-right font-semibold sm:table-cell">လုပ်ပြီး</th>
                <th className="hidden w-32 px-3 py-2.5 text-right font-semibold md:table-cell">ရောင်းရငွေ</th>
                <th className="hidden w-28 px-3 py-2.5 text-right font-semibold lg:table-cell">Commission</th>
                <th className="hidden w-24 px-3 py-2.5 text-right font-semibold lg:table-cell">Tip</th>
                <th className="w-32 px-3 py-2.5 text-right font-semibold">ရမယ့်ငွေ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[.05]">
              {staff.map((p, i) => (
                <tr key={p.id} className={i === 0 && p.commission + p.tips ? "bg-pink-50/40" : ""}>
                  <td className="num px-3 py-2.5 text-ink-dim">{i + 1}</td>
                  <td className="truncate px-3 py-2.5 font-semibold">
                    {p.name}
                    <span className="num block text-[12px] font-normal text-ink-dim sm:hidden">{p.jobs} ခု</span>
                  </td>
                  <td className="num hidden px-3 py-2.5 text-right sm:table-cell">{p.jobs} ခု</td>
                  <td className="num hidden px-3 py-2.5 text-right md:table-cell">{m.fmt(p.sales)}</td>
                  <td className="num hidden px-3 py-2.5 text-right lg:table-cell">{m.fmt(p.commission)}</td>
                  <td className="num hidden px-3 py-2.5 text-right lg:table-cell">{m.fmt(p.tips)}</td>
                  <td className="num px-3 py-2.5 text-right font-bold">{m.fmt(p.commission + p.tips)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
