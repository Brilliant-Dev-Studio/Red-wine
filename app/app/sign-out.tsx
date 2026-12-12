"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { authClient } from "@/lib/auth-client";
import { staffSignOut } from "../login/actions";

/** `staff`: a PIN session — ends it and goes back to the PIN pad. */
export function ShopSignOut({ compact = false, staff = false }: { compact?: boolean; staff?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      aria-label={compact ? (staff ? "ဝန်ထမ်း ပြောင်းမယ်" : "ထွက်မယ်") : undefined}
      title={compact ? (staff ? "ဝန်ထမ်း ပြောင်းမယ်" : "ထွက်မယ်") : undefined}
      onClick={async () => {
        setPending(true);
        if (staff) await staffSignOut();
        else await authClient.signOut();
        router.replace(staff ? "/login?as=staff" : "/login");
        router.refresh();
      }}
      className={
        compact
          ? "grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white/80 transition-colors hover:bg-white/15 hover:text-white disabled:cursor-wait"
          : "inline-flex h-11 min-w-[6.5rem] items-center justify-center gap-2 rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 transition-colors hover:bg-[#f4f1f2] disabled:cursor-wait disabled:opacity-70"
      }
    >
      {pending ? (
        <Spinner className="h-4 w-4" />
      ) : (
        <svg viewBox="0 0 24 24" className={compact ? "h-[18px] w-[18px]" : "h-4 w-4"} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 17l5-5-5-5M15 12H3" />
        </svg>
      )}
      {compact ? null : "ထွက်မယ်"}
    </button>
  );
}
