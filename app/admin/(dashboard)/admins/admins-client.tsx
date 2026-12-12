"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { btnGhost, btnPrimary, ConfirmSheet, ErrorText, input, SecretView, Sheet } from "../shops/[id]/detail-client";
import { panelRoleLabel, panelRoleNote, type PanelRole } from "@/lib/admin-roles";
import { addAdmin, resetAdminPassword, setAdminBlocked, setAdminRole, type AddAdminResult } from "./actions";

export type AdminRow = {
  id: string;
  name: string;
  email: string;
  role: PanelRole;
  blocked: boolean;
  /** Still on a temporary password. */
  temp: boolean;
  me: boolean;
  createdAt: string;
  lastSeen: string | null;
};

const when = (iso: string | null) => {
  if (!iso) return "မဝင်ရသေး";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 2) return "အခုလေးတင်";
  if (min < 60) return `${min} မိနစ်က`;
  if (min < 1440) return `${Math.floor(min / 60)} နာရီက`;
  if (min < 43200) return `${Math.floor(min / 1440)} ရက်က`;
  return new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "short", year: "numeric" });
};

/* ---------- add ---------- */

export function AddAdminButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${btnPrimary} h-12 w-full px-5 text-[15px] sm:w-auto`}>
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        လူ ထည့်မယ်
      </button>
      {open ? <AddSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AddSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<AddAdminResult | null, FormData>(addAdmin, null);
  const done = () => {
    router.refresh();
    onClose();
  };
  if (state?.ok) {
    return (
      <Sheet title="Admin ထည့်ပြီးပါပြီ" onClose={done}>
        <SecretView label="ယာယီ password" value={state.password} note={`${state.name} (${state.email}) ကို ဒီ password ပို့ပေးပါ။ ပထမဆုံး ဝင်တဲ့အခါ ကိုယ်ပိုင် password ပြောင်းခိုင်းပါမယ်။`} onDone={done} />
      </Sheet>
    );
  }
  const err = state && !state.ok ? state : null;
  const v = err?.values ?? { name: "", email: "", role: "billing" as PanelRole };
  return (
    <Sheet title="လူ ထည့်မယ်" onClose={onClose} busy={pending}>
      <form action={action} className="space-y-4" noValidate>
        <RolePicker defaultValue={v.role} />
        <div>
          <label htmlFor="admin-name" className="mb-1.5 block text-[14px] font-semibold">
            နာမည်
          </label>
          <input id="admin-name" name="name" defaultValue={v.name} autoComplete="name" required className={input} aria-invalid={err?.field === "name" || undefined} />
          {err?.field === "name" ? <ErrorText>{err.error}</ErrorText> : null}
        </div>
        <div>
          <label htmlFor="admin-email" className="mb-1.5 block text-[14px] font-semibold">
            Email
          </label>
          <input id="admin-email" name="email" type="email" inputMode="email" defaultValue={v.email} autoComplete="off" required className={input} aria-invalid={err?.field === "email" || undefined} />
          {err?.field === "email" ? <ErrorText>{err.error}</ErrorText> : null}
        </div>
        {err && !err.field ? <ErrorText>{err.error}</ErrorText> : null}
        <p className="rounded-2xl bg-amber-50 px-3.5 py-3 text-[13.5px] leading-[1.7] text-amber-900">Admin က ဆိုင် အကုန်လုံးရဲ့ data ကို မြင်ရပြီး ပြင်နိုင်ပါတယ်။ ယုံရတဲ့သူကိုပဲ Admin ပေးပါ။</p>
        <button type="submit" disabled={pending} aria-busy={pending} className={`${btnPrimary} h-12 w-full text-[15px]`}>
          {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
          ထည့်မယ်
        </button>
      </form>
    </Sheet>
  );
}

/** Radio cards: billing staff (default) or full admin. */
function RolePicker({ defaultValue }: { defaultValue: PanelRole }) {
  const [role, setRole] = useState<PanelRole>(defaultValue);
  const order: PanelRole[] = ["billing", "admin"];
  return (
    <div>
      <input type="hidden" name="role" value={role} />
      <p className="mb-2 text-[14px] font-semibold">ဘာလုပ်ခွင့် ပေးမလဲ</p>
      <div role="radiogroup" aria-label="ဘာလုပ်ခွင့် ပေးမလဲ" className="grid gap-2 sm:grid-cols-2">
        {order.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={role === r}
            onClick={() => setRole(r)}
            className={`rounded-2xl px-4 py-3 text-left ring-1 ${role === r ? "bg-pink-50 ring-2 ring-pink-500" : "ring-black/10 hover:bg-[#fcf8fa]"}`}
          >
            <span className="block text-[15px] font-semibold">{panelRoleLabel[r]}</span>
            <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-dim">{panelRoleNote[r]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- list ---------- */

type Open = { kind: "reset" | "block" | "unblock" | "role"; row: AdminRow } | null;

export function AdminsList({ rows }: { rows: AdminRow[] }) {
  const [open, setOpen] = useState<Open>(null);
  const active = rows.filter((r) => !r.blocked && r.role === "admin").length;
  const close = () => setOpen(null);

  return (
    <>
      <ul className="divide-y divide-black/[.05] rounded-3xl bg-white ring-1 ring-black/[.06]">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-[15px] font-bold ${r.blocked ? "bg-[#ebe6e8] text-ink-dim" : "bg-pink-100 text-pink-800"}`} aria-hidden>
                {r.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-semibold leading-[1.5]">
                  <span className="truncate">{r.name}</span>
                  {r.me ? <Badge tone="pink">ကိုယ်</Badge> : null}
                  {r.role === "billing" ? <Badge tone="sky">{panelRoleLabel.billing}</Badge> : null}
                  {r.blocked ? <Badge tone="grey">ပိတ်ထား</Badge> : r.temp ? <Badge tone="amber">ယာယီ password</Badge> : null}
                </p>
                <p className="truncate text-[13px] text-ink-dim">{r.email}</p>
                <p className="text-[12.5px] text-ink-dim">နောက်ဆုံး ဝင်ခဲ့တာ · {when(r.lastSeen)}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:shrink-0 sm:justify-end">
              {r.me ? (
                <Link href="/admin/password" className={`${btnGhost} flex-1 sm:flex-none`}>
                  Password ပြောင်းမယ်
                </Link>
              ) : r.blocked ? (
                <button type="button" onClick={() => setOpen({ kind: "unblock", row: r })} className={`${btnGhost} flex-1 sm:flex-none`}>
                  ပြန်ဖွင့်မယ်
                </button>
              ) : (
                <>
                  <button type="button" onClick={() => setOpen({ kind: "reset", row: r })} className={`${btnGhost} flex-1 sm:flex-none`}>
                    Password reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen({ kind: "role", row: r })}
                    disabled={r.role === "admin" && active <= 1}
                    title={r.role === "admin" && active <= 1 ? "နောက်ဆုံး admin ကို ပြောင်းလို့ မရပါ" : undefined}
                    className={`${btnGhost} flex-1 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none`}
                  >
                    Role ပြောင်းမယ်
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen({ kind: "block", row: r })}
                    disabled={r.role === "admin" && active <= 1}
                    title={r.role === "admin" && active <= 1 ? "နောက်ဆုံး admin ကို ပိတ်လို့ မရပါ" : undefined}
                    className={`${btnGhost} flex-1 text-red-700 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none`}
                  >
                    ပိတ်မယ်
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12.5px] leading-[1.6] text-ink-dim">ကိုယ့်ကိုယ်ကို ပိတ်လို့ မရပါ။ နောက်ဆုံး Admin တစ်ယောက်ကိုလည်း ပိတ်တာ၊ role ပြောင်းတာ မလုပ်နိုင်ပါ။</p>

      {open?.kind === "reset" ? (
        <ConfirmSheet
          title="Password reset"
          body={
            <>
              <b className="text-ink">{open.row.name}</b> အတွက် ယာယီ password အသစ် ထုတ်မယ်။ သူ့ device အားလုံးကနေ logout ဖြစ်ပြီး နောက်တစ်ခါ ဝင်ရင် password ပြောင်းခိုင်းမယ်။
            </>
          }
          confirmLabel="Password အသစ် ထုတ်မယ်"
          run={() => resetAdminPassword(open.row.id)}
          secretLabel="ယာယီ password"
          secretNote={`${open.row.email} အတွက် password အသစ်ပါ။ သူ့ဆီ ပို့ပေးပါ။`}
          onClose={close}
        />
      ) : null}
      {open?.kind === "role" ? (
        <ConfirmSheet
          title="Role ပြောင်းမယ်"
          body={
            <>
              <b className="text-ink">{open.row.name}</b> ကို <b className="text-ink">{panelRoleLabel[open.row.role === "admin" ? "billing" : "admin"]}</b> ပြောင်းမယ် (
              {panelRoleNote[open.row.role === "admin" ? "billing" : "admin"]})။ သူ့ device တွေကနေ logout ဖြစ်ပြီး ပြန်ဝင်ရမယ်။
            </>
          }
          confirmLabel="ပြောင်းမယ်"
          run={() => setAdminRole(open.row.id, open.row.role === "admin" ? "billing" : "admin")}
          onClose={close}
        />
      ) : null}
      {open?.kind === "block" ? (
        <ConfirmSheet
          title="Admin ကို ပိတ်မယ်"
          body={
            <>
              <b className="text-ink">{open.row.name}</b> ဒီ admin panel ကို ဝင်လို့ မရတော့ဘူး။ အခု ဝင်ထားရင်လည်း ထွက်သွားမယ်။ နောက်မှ ပြန်ဖွင့်လို့ ရတယ်။
            </>
          }
          confirmLabel="ပိတ်မယ်"
          danger
          run={() => setAdminBlocked(open.row.id, true)}
          onClose={close}
        />
      ) : null}
      {open?.kind === "unblock" ? (
        <ConfirmSheet
          title="Admin ကို ပြန်ဖွင့်မယ်"
          body={
            <>
              <b className="text-ink">{open.row.name}</b> ဒီ admin panel ကို ပြန်ဝင်လို့ ရမယ်။
            </>
          }
          confirmLabel="ပြန်ဖွင့်မယ်"
          run={() => setAdminBlocked(open.row.id, false)}
          onClose={close}
        />
      ) : null}
    </>
  );
}

function Badge({ tone, children }: { tone: "pink" | "grey" | "amber" | "sky"; children: string }) {
  const c = tone === "pink" ? "bg-pink-50 text-pink-700" : tone === "amber" ? "bg-amber-50 text-amber-800" : tone === "sky" ? "bg-sky-50 text-sky-800" : "bg-[#f1edef] text-ink-dim";
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${c}`}>{children}</span>;
}
