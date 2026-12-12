"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useMoney } from "@/app/_components/money";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Pagination } from "@/app/_components/ui/pagination";
import { Spinner } from "@/app/_components/ui/spinner";
import { usePaged } from "@/app/_components/ui/use-paged";
import type { StaffRole } from "@/lib/db/schema";
import { effectivePerms, PERM_GROUPS, PERM_INFO, PERMS, ROLE_PERMS, type Perm, type Perms } from "@/lib/permissions";
import { STAFF_LIMITS } from "@/lib/pricing";
import type { StaffRow } from "@/lib/staff-data";
import { Avatar, EDIT_ICON, Svg, TRASH_ICON } from "../customers/bits";
import { createStaff, deleteStaff, resetStaffPin, setStaffActive, updateStaff } from "./actions";

const PAGE = 25;
const ROLES: Record<StaffRole, { label: string; hint: string }> = {
  cashier: { label: "ငွေကိုင်", hint: "ရောင်း၊ ငွေရှင်း၊ တန်းစီ" },
  manager: { label: "မန်နေဂျာ", hint: "ငွေကိုင် + ပစ္စည်း၊ stock၊ အစီရင်ခံစာ၊ အမြတ်" },
};
const LOCK_ICON = "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3";
const KEY_ICON = "M14 10a4 4 0 10-3.9 4H11l1.5 1.5L14 14l1.5 1.5L17 14l2 2v3h-3l-5.5-5.5";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "မဝင်ရသေး";

/** Active staff per role: only they take one of the package's accounts. */
type Used = Record<StaffRole, number>;

type Sheet = { kind: "new" } | { kind: "edit"; row: StaffRow } | { kind: "pin"; row: StaffRow } | { kind: "delete"; row: StaffRow } | { kind: "shown"; name: string; pin: string };

/** `children`: KPI tiles (server). `picker`: the date range control. */
export function StaffView({ rows, period, picker, service, children }: { rows: StaffRow[]; period: string; picker: ReactNode; service: boolean; children: ReactNode }) {
  const m = useMoney();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const paged = usePaged(rows, PAGE, "");
  const close = () => setSheet(null);
  const used: Used = { manager: 0, cashier: 0 };
  for (const r of rows) if (r.status === "active") used[r.role]++;

  return (
    <div id="staff-top" className="scroll-mt-24 space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">Staff များ</h1>
          <p className="text-[13.5px] text-ink-dim">ဝန်ထမ်းတွေ PIN ၆ လုံးနဲ့ ဒီ device မှာ ဝင်ပြီး ရောင်းနိုင်ပါတယ်</p>
          <p className="mt-1.5 flex flex-wrap gap-1.5 text-[12.5px]" aria-label="Package ပါ account">
            {(["manager", "cashier"] as const).map((k) => (
              <span key={k} className={`num whitespace-nowrap rounded-full px-2.5 py-0.5 font-semibold ring-1 ${used[k] >= STAFF_LIMITS[k] ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-white text-ink-dim ring-black/[.06]"}`}>
                {ROLES[k].label} {used[k]}/{STAFF_LIMITS[k]}
              </span>
            ))}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          {picker}
          <button type="button" onClick={() => setSheet({ kind: "new" })} className="btn-primary inline-flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-semibold max-sm:w-full max-sm:justify-center">
            <Svg d="M12 5v14M5 12h14" />
            <span className="whitespace-nowrap">ဝန်ထမ်း အသစ်</span>
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
          <Icon3D name="people" size={56} />
          <h2 className="mt-3 text-[18px]">ဝန်ထမ်း မရှိသေးပါ</h2>
          <p className="mt-1 max-w-sm text-[14px] leading-[1.6] text-ink-dim">ဝန်ထမ်း ထည့်ရင် ဘယ်သူ ဘယ်လောက် ရောင်းလဲ၊ commission ဘယ်လောက် ရလဲ သိရပါမယ်။</p>
          <button type="button" onClick={() => setSheet({ kind: "new" })} className="btn-primary mt-5 inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-semibold">
            <Svg d="M12 5v14M5 12h14" />
            ဝန်ထမ်း ထည့်မယ်
          </button>
        </div>
      ) : (
        <>
          {children}

          {/* phone */}
          <ul className="space-y-2.5 md:hidden">
            {paged.items.map((r) => (
              <li key={r.id} className={`relative rounded-2xl bg-white p-3 ring-1 ring-black/[.06] has-[[aria-expanded=true]]:z-20 ${r.status === "disabled" ? "opacity-70" : ""}`}>
                <div className="flex items-center gap-3">
                  <Avatar name={r.name} size={46} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold leading-[1.5]">{r.name}</p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <RoleTag role={r.role} />
                      <CustomTag r={r} />
                      <StatusTag active={r.status === "active"} />
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => setSheet({ kind: "edit", row: r })} aria-label={`${r.name} ပြင်မယ်`} className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim hover:bg-[#f4f1f2]">
                      <Svg d={EDIT_ICON} />
                    </button>
                    <RowMenu r={r} onPin={() => setSheet({ kind: "pin", row: r })} onDelete={() => setSheet({ kind: "delete", row: r })} />
                  </div>
                </div>
                <dl className="num mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#faf7f8] p-2.5 text-center">
                  <Stat k="ရောင်း" v={m.fmt(r.amount)} sub={`${r.orders} ခု`} />
                  <Stat k="Commission" v={m.fmt(r.commission)} sub={`${r.jobs} ခု`} />
                  <Stat k="Tip" v={m.fmt(r.tips)} />
                </dl>
              </li>
            ))}
          </ul>

          {/* md+ */}
          <div className="hidden rounded-3xl bg-white ring-1 ring-black/[.06] md:block">
            <table className="w-full table-fixed text-left">
              <thead className="text-[12px] font-semibold text-ink-dim">
                <tr className="border-b border-black/[.06] [&>th]:bg-[#faf8f9] [&>th]:py-3 [&>th:first-child]:rounded-tl-3xl [&>th:last-child]:rounded-tr-3xl">
                  <th scope="col" className="w-12 pl-5 pr-1 text-right">
                    #
                  </th>
                  <th scope="col" className="px-4">
                    ဝန်ထမ်း
                  </th>
                  <th scope="col" className="w-36 px-4 text-right">
                    ရောင်းရငွေ
                  </th>
                  <th scope="col" className={`w-36 px-4 text-right ${service ? "" : "hidden lg:table-cell"}`}>
                    Commission
                  </th>
                  <th scope="col" className="hidden w-28 px-4 text-right xl:table-cell">
                    Tip
                  </th>
                  <th scope="col" className="hidden w-36 px-4 lg:table-cell">
                    နောက်ဆုံး ဝင်တာ
                  </th>
                  <th scope="col" className="w-[7.5rem] pl-2 pr-5">
                    <span className="sr-only">လုပ်ဆောင်ချက်</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[.05]">
                {paged.items.map((r, i) => (
                  <tr key={r.id} className={`hover:bg-[#fcf8fa] [&:last-child>td:first-child]:rounded-bl-3xl [&:last-child>td:last-child]:rounded-br-3xl ${r.status === "disabled" ? "text-ink-dim" : ""}`}>
                    <td className="num py-3 pl-5 pr-1 text-right align-middle text-[12.5px] text-ink-dim">{paged.offset + i + 1}</td>
                    <td className="px-4 py-3 align-middle">
                      <div className="flex items-center gap-3">
                        <span className={r.status === "disabled" ? "opacity-60 grayscale" : ""}>
                          <Avatar name={r.name} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[14.5px] font-semibold leading-[1.5]">{r.name}</p>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <RoleTag role={r.role} />
                            <CustomTag r={r} />
                            <StatusTag active={r.status === "active"} />
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right align-middle">
                      <p className="num whitespace-nowrap text-[14.5px] font-bold leading-[1.5]">{m.fmt(r.amount)}</p>
                      <p className="num text-[12px] leading-[1.5] text-ink-dim">{r.orders} အော်ဒါ</p>
                    </td>
                    <td className={`px-4 py-3 text-right align-middle ${service ? "" : "hidden lg:table-cell"}`}>
                      <p className="num whitespace-nowrap text-[14.5px] font-bold leading-[1.5] text-pink-700">{m.fmt(r.commission)}</p>
                      <p className="num text-[12px] leading-[1.5] text-ink-dim">{r.jobs} ခု လုပ်</p>
                    </td>
                    <td className="num hidden px-4 py-3 text-right align-middle text-[14px] font-semibold xl:table-cell">{r.tips ? m.fmt(r.tips) : <span className="text-ink-dim/60">—</span>}</td>
                    <td className="num hidden px-4 py-3 align-middle text-[13px] leading-[1.5] text-ink-dim lg:table-cell">{when(r.lastLoginAt)}</td>
                    <td className="py-3 pl-2 pr-5 align-middle">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => setSheet({ kind: "edit", row: r })} aria-label={`${r.name} ပြင်မယ်`} title="ပြင်မယ်" className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim hover:bg-[#f4f1f2] hover:text-pink-950">
                          <Svg d={EDIT_ICON} />
                        </button>
                        <RowMenu r={r} onPin={() => setSheet({ kind: "pin", row: r })} onDelete={() => setSheet({ kind: "delete", row: r })} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination page={paged.page} pages={paged.pages} total={rows.length} size={PAGE} onChange={paged.setPage} anchorId="staff-top" noun="ယောက်" />
          <p className="text-center text-[12.5px] leading-[1.6] text-ink-dim">ရောင်းရငွေ၊ commission၊ tip တွေက {period} အတွက်ပါ။</p>
        </>
      )}

      {sheet?.kind === "new" || sheet?.kind === "edit" ? (
        <StaffSheet row={sheet.kind === "edit" ? sheet.row : null} used={used} onClose={close} onPin={(name, pin) => setSheet({ kind: "shown", name, pin })} />
      ) : null}
      {sheet?.kind === "pin" ? <PinSheet row={sheet.row} onClose={close} onPin={(name, pin) => setSheet({ kind: "shown", name, pin })} /> : null}
      {sheet?.kind === "shown" ? <PinShown name={sheet.name} pin={sheet.pin} onClose={close} /> : null}
      {sheet?.kind === "delete" ? <ConfirmDelete row={sheet.row} onClose={close} /> : null}
    </div>
  );
}

/* ---------- bits ---------- */

function Stat({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11.5px] text-ink-dim">{k}</dt>
      <dd className="truncate text-[14px] font-bold leading-[1.5]">{v}</dd>
      {sub ? <dd className="text-[11px] text-ink-dim">{sub}</dd> : null}
    </div>
  );
}

function RoleTag({ role }: { role: StaffRole }) {
  return (
    <span className={`whitespace-nowrap rounded-md px-1.5 text-[11.5px] font-semibold leading-[1.6] ${role === "manager" ? "bg-violet-50 text-violet-700" : "bg-[#f4f1f2] text-ink-dim"}`}>{ROLES[role].label}</span>
  );
}

/** Shown when the owner changed this person's permissions away from the role preset. */
function CustomTag({ r }: { r: StaffRow }) {
  const n = Object.keys(r.perms ?? {}).length;
  if (!n) return null;
  const hidesCost = r.perms.viewCost === false;
  return (
    <span title="ခွင့်ပြုချက် ပြင်ထားတယ်" className="whitespace-nowrap rounded-md bg-amber-50 px-1.5 text-[11.5px] font-semibold leading-[1.6] text-amber-800">
      {hidesCost ? "အမြတ် ဖျောက်ထား" : "ခွင့် ပြင်ထား"}
    </span>
  );
}

function StatusTag({ active }: { active: boolean }) {
  return active ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-semibold leading-[1.6] text-emerald-700">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      အလုပ်လုပ်နေ
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-semibold leading-[1.6] text-ink-dim">
      <Svg d={LOCK_ICON} className="h-3 w-3" />
      ပိတ်ထား
    </span>
  );
}

function RowMenu({ r, onPin, onDelete }: { r: StaffRow; onPin: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const id = `smenu-${r.id}`;
  const active = r.status === "active";

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const item = "flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-medium hover:bg-[#f6f4f5] disabled:opacity-60";
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const toggle = () =>
    start(async () => {
      const res = await setStaffActive(r.id, !active);
      if (res.ok) setOpen(false);
      else setError(res.error);
    });

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${r.name} နောက်ထပ်`}
        title="နောက်ထပ်"
        className={`grid h-11 w-11 place-items-center rounded-xl text-ink-dim transition-colors hover:bg-[#f4f1f2] hover:text-pink-950 ${open ? "bg-[#f4f1f2] text-pink-950" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="19" cy="12" r="1.7" />
        </svg>
      </button>
      {open ? (
        <div id={id} role="menu" className="fade-in absolute right-0 top-12 z-30 w-56 rounded-2xl bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(20,16,18,.25)] ring-1 ring-black/[.07]">
          <button role="menuitem" type="button" onClick={pick(onPin)} className={item}>
            <Svg d={KEY_ICON} />
            PIN အသစ် ပေးမယ်
          </button>
          <button role="menuitem" type="button" onClick={toggle} disabled={pending} aria-busy={pending} className={item}>
            {pending ? <Spinner className="h-[18px] w-[18px]" /> : <Svg d={active ? LOCK_ICON : "M5 12.5l4.5 4.5L19 7.5"} />}
            {active ? "ပိတ်ထားမယ်" : "ပြန်ဖွင့်မယ်"}
          </button>
          <div className="my-1 h-px bg-black/[.06]" aria-hidden />
          <button role="menuitem" type="button" onClick={pick(onDelete)} className={`${item} text-red-600 hover:bg-red-50`}>
            <Svg d={TRASH_ICON} />
            ဖျက်မယ်
          </button>
          {error ? (
            <p role="alert" className="px-3 pb-1 text-[12.5px] text-red-600">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* ---------- sheets ---------- */

function Shell({ title, onClose, pending, children, footer }: { title: string; onClose: () => void; pending?: boolean; children: ReactNode; footer: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose, pending]);
  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="staff-sheet-title">
      <div className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" onClick={() => !pending && onClose()} aria-hidden />
      <div className="rise-in relative flex max-h-[94svh] w-full flex-col rounded-t-[28px] bg-white sm:max-w-[460px] sm:rounded-[28px]">
        <div className="flex items-center justify-between border-b border-black/[.06] px-5 py-4">
          <h2 id="staff-sheet-title" className="truncate text-[17px] font-bold leading-[1.5]">
            {title}
          </h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-dim hover:bg-[#f4f1f2]">
            <Svg d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">{children}</div>
        <div className="border-t border-black/[.06] px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">{footer}</div>
      </div>
    </div>
  );
}

/** PIN: let the shop pick one, or generate. */
function PinField({ auto, setAuto, pin, setPin, bad }: { auto: boolean; setAuto: (v: boolean) => void; pin: string; setPin: (v: string) => void; bad: boolean }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[13px] font-semibold text-ink-dim">PIN (ဂဏန်း ၆ လုံး)</legend>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
        <button type="button" aria-pressed={auto} onClick={() => setAuto(true)} className="h-11 rounded-xl text-[14px] font-semibold text-ink-dim aria-pressed:bg-white aria-pressed:text-[#141012] aria-pressed:shadow-sm">
          အလိုလို ထုတ်မယ်
        </button>
        <button type="button" aria-pressed={!auto} onClick={() => setAuto(false)} className="h-11 rounded-xl text-[14px] font-semibold text-ink-dim aria-pressed:bg-white aria-pressed:text-[#141012] aria-pressed:shadow-sm">
          ကိုယ်တိုင် ထည့်မယ်
        </button>
      </div>
      {auto ? (
        <p className="mt-2 text-[13px] leading-[1.6] text-ink-dim">သိမ်းပြီးရင် PIN ကို တစ်ခါပဲ ပြမယ်။ ဝန်ထမ်းကို ပေးလိုက်ပါ။</p>
      ) : (
        <input
          aria-label="PIN"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/[^\d၀-၉]/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="off"
          type="password"
          placeholder="••••••"
          className={`num mt-2 h-14 w-full rounded-2xl text-center text-[24px] font-bold tracking-[.5em] outline-none ring-1 focus:ring-2 ${bad ? "ring-red-400 focus:ring-red-400" : "ring-black/10 focus:ring-pink-400"}`}
        />
      )}
    </fieldset>
  );
}

function StaffSheet({ row, used, onClose, onPin }: { row: StaffRow | null; used: Used; onClose: () => void; onPin: (name: string, pin: string) => void }) {
  // A role is open if it has a free account; someone already in it (or turned off) keeps theirs.
  const open = (k: StaffRole) => (row && (row.role === k || row.status !== "active")) || used[k] < STAFF_LIMITS[k];
  const first: StaffRole = row?.role ?? (open("cashier") || !open("manager") ? "cashier" : "manager");
  const [name, setName] = useState(row?.name ?? "");
  const [role, setRole] = useState<StaffRole>(first);
  const [perms, setPerms] = useState<Perms>(() => effectivePerms(first, row?.perms));
  const [auto, setAuto] = useState(true);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  const ready = name.trim() && open(role) && (row || auto || pin.length === 6);

  const submit = () =>
    start(async () => {
      const res = row ? await updateStaff({ id: row.id, name, role, perms }) : await createStaff({ name, role, pin: auto ? null : pin, perms });
      if (!res.ok) return setError({ msg: res.error, field: res.field });
      if (res.pin) onPin(name.trim(), res.pin);
      else onClose();
    });

  return (
    <Shell
      title={row ? "ဝန်ထမ်း ပြင်မယ်" : "ဝန်ထမ်း အသစ်"}
      onClose={onClose}
      pending={pending}
      footer={
        <button type="button" onClick={submit} disabled={!ready || pending} aria-busy={pending} className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:opacity-50">
          {pending ? <Spinner className="h-5 w-5" /> : null}
          {row ? "သိမ်းမယ်" : "ထည့်မယ်"}
        </button>
      }
    >
      <div>
        <label htmlFor="st-name" className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
          နာမည် <span className="text-pink-600">*</span>
        </label>
        <input
          id="st-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="off"
          autoFocus
          placeholder="ဥပမာ — မသန္တာ"
          className={`h-12 w-full rounded-2xl px-4 text-[16px] outline-none ring-1 placeholder:text-ink-dim/60 focus:ring-2 ${error?.field === "name" ? "ring-red-400" : "ring-black/10 focus:ring-pink-400"}`}
        />
      </div>
      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold text-ink-dim">ရာထူး</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(ROLES) as StaffRole[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={role === k}
              disabled={!open(k)}
              onClick={() => (setRole(k), setPerms({ ...ROLE_PERMS[k] }))}
              className="rounded-2xl p-3.5 text-left ring-1 ring-black/10 transition-colors disabled:cursor-not-allowed disabled:bg-[#f7f4f5] disabled:opacity-70 aria-pressed:bg-pink-50 aria-pressed:ring-2 aria-pressed:ring-pink-500"
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-[14.5px] font-semibold leading-[1.5]">{ROLES[k].label}</span>
                <span className="num whitespace-nowrap text-[12px] font-semibold text-ink-dim">
                  {used[k]}/{STAFF_LIMITS[k]}
                  {open(k) ? "" : " · ပြည့်ပြီ"}
                </span>
              </span>
              <span className="block text-[12.5px] leading-[1.5] text-ink-dim">{ROLES[k].hint}</span>
            </button>
          ))}
        </div>
        {!open(role) ? (
          <p className="mt-2 rounded-2xl bg-amber-50 px-4 py-3 text-[13.5px] leading-[1.6] text-amber-900">
            Package မှာ ပါတဲ့ account တွေ ပြည့်နေပါပြီ။ မသုံးတော့တဲ့ ဝန်ထမ်းကို ပိတ်ပြီးမှ ထပ်ထည့်ပါ၊ ဒါမှမဟုတ် EasyPOS ကို ဆက်သွယ်ပါ။
          </p>
        ) : null}
      </fieldset>
      <PermEditor role={role} perms={perms} setPerms={setPerms} />
      {row ? null : <PinField auto={auto} setAuto={setAuto} pin={pin} setPin={setPin} bad={error?.field === "pin"} />}
      {error ? (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] leading-[1.6] text-red-700">
          {error.msg}
        </p>
      ) : null}
    </Shell>
  );
}

function PinSheet({ row, onClose, onPin }: { row: StaffRow; onClose: () => void; onPin: (name: string, pin: string) => void }) {
  const [auto, setAuto] = useState(true);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const submit = () =>
    start(async () => {
      const res = await resetStaffPin(row.id, auto ? null : pin);
      if (res.ok && res.pin) onPin(row.name, res.pin);
      else if (!res.ok) setError(res.error);
    });
  return (
    <Shell
      title={`${row.name} — PIN အသစ်`}
      onClose={onClose}
      pending={pending}
      footer={
        <button type="button" onClick={submit} disabled={pending || (!auto && pin.length !== 6)} aria-busy={pending} className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:opacity-50">
          {pending ? <Spinner className="h-5 w-5" /> : null}
          PIN ပြောင်းမယ်
        </button>
      }
    >
      <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[13.5px] leading-[1.6] text-amber-900">PIN အဟောင်း ချက်ချင်း သုံးမရတော့ပါ။</p>
      <PinField auto={auto} setAuto={setAuto} pin={pin} setPin={setPin} bad={!!error} />
      {error ? (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] leading-[1.6] text-red-700">
          {error}
        </p>
      ) : null}
    </Shell>
  );
}

/** The PIN, once. It is never stored or shown again. */
function PinShown({ name, pin, onClose }: { name: string; pin: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Shell
      title="PIN ရပါပြီ"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} autoFocus className="btn-primary h-14 w-full rounded-2xl text-[16px] font-semibold">
          မှတ်ပြီးပြီ
        </button>
      }
    >
      <div className="text-center">
        <p className="text-[14px] leading-[1.6] text-ink-dim">
          <span className="font-semibold text-[#141012]">{name}</span> ရဲ့ PIN
        </p>
        <p className="num mt-3 select-all rounded-2xl bg-[#141012] py-5 text-[34px] font-bold tracking-[.35em] text-white">{pin}</p>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(pin);
            setCopied(true);
          }}
          className="mt-3 inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
        >
          <Svg d={copied ? "M5 12.5l4.5 4.5L19 7.5" : "M9 9h10v11H9zM5 15V4h10"} />
          {copied ? "ကူးပြီးပြီ" : "ကူးမယ်"}
        </button>
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-[13.5px] leading-[1.6] text-amber-900">ဒီ PIN ကို တစ်ခါပဲ ပြမယ်။ ပိတ်ပြီးရင် ပြန်ကြည့်လို့ မရပါ — မေ့ရင် PIN အသစ် ပေးရပါမယ်။</p>
      </div>
    </Shell>
  );
}

function ConfirmDelete({ row, onClose }: { row: StaffRow; onClose: () => void }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <Shell
      title={`“${row.name}” ကို ဖျက်မလား?`}
      onClose={onClose}
      pending={pending}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} disabled={pending} className="h-12 rounded-2xl text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
            မဖျက်တော့ဘူး
          </button>
          <button
            type="button"
            disabled={pending}
            aria-busy={pending}
            onClick={() =>
              start(async () => {
                const res = await deleteStaff(row.id);
                if (res.ok) onClose();
                else setError(res.error);
              })
            }
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-red-600 text-[15px] font-semibold text-white hover:bg-red-700 disabled:opacity-70"
          >
            {pending ? <Spinner className="h-4 w-4" /> : null}
            ဖျက်မယ်
          </button>
        </div>
      }
    >
      <p className="text-[14px] leading-[1.6] text-ink-dim">အရောင်း မှတ်တမ်း မရှိသေးတဲ့ ဝန်ထမ်းကိုပဲ ဖျက်လို့ရပါတယ်။ မှတ်တမ်း ရှိရင် &ldquo;ပိတ်ထားမယ်&rdquo; ကို သုံးပါ။</p>
      {error ? (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] leading-[1.6] text-red-700">
          {error}
        </p>
      ) : null}
    </Shell>
  );
}

/** Switch single permissions on/off on top of the role preset. */
function PermEditor({ role, perms, setPerms }: { role: StaffRole; perms: Perms; setPerms: (p: Perms) => void }) {
  const preset = ROLE_PERMS[role];
  const changed = PERMS.some((p) => perms[p] !== preset[p]);
  const flip = (p: Perm) => setPerms({ ...perms, [p]: !perms[p] });
  return (
    <fieldset className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <legend className="text-[13px] font-semibold text-ink-dim">ခွင့်ပြုချက်</legend>
        {changed ? (
          <button type="button" onClick={() => setPerms({ ...preset })} className="-mr-2 h-11 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-pink-700 hover:bg-pink-50">
            {ROLES[role].label} ပုံမှန် ပြန်ထားမယ်
          </button>
        ) : (
          <span className="whitespace-nowrap text-[12.5px] text-ink-dim">{ROLES[role].label} ပုံမှန်</span>
        )}
      </div>
      {PERM_GROUPS.map((g) => (
        <div key={g.id}>
          <p className="mb-1.5 text-[12px] font-semibold text-ink-dim">{g.label}</p>
          <ul className="divide-y divide-black/[.05] rounded-2xl ring-1 ring-black/[.08]">
            {PERMS.filter((p) => PERM_INFO[p].group === g.id).map((p) => (
              <li key={p}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={perms[p]}
                  onClick={() => flip(p)}
                  className="flex min-h-[56px] w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[#fcf8fa]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold leading-[1.5]">
                      {PERM_INFO[p].label}
                      {perms[p] !== preset[p] ? <span className="ml-1.5 whitespace-nowrap rounded-md bg-amber-50 px-1.5 text-[11px] font-semibold text-amber-800">ပြင်ထား</span> : null}
                    </span>
                    <span className="block text-[12.5px] leading-[1.5] text-ink-dim">{PERM_INFO[p].hint}</span>
                  </span>
                  <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors motion-reduce:transition-none ${perms[p] ? "bg-pink-600" : "bg-[#d9d4d6]"}`}>
                    <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${perms[p] ? "left-[22px]" : "left-0.5"}`} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="text-[12.5px] leading-[1.6] text-ink-dim">ပြောင်းတာ ချက်ချင်း သက်ရောက်မယ်။ ဆိုင်ရှင်က အကုန် အမြဲ ကြည့်လို့ရတယ်။</p>
    </fieldset>
  );
}
