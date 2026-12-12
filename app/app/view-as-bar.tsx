"use client";

import { useTransition } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { stopViewingAsOwner } from "./view-as-actions";

/** Shown across the shop app while an admin is signed in as the owner. */
export function ViewAsBar({ admin, shop, until }: { admin: string; shop: string; until: string }) {
  const [pending, start] = useTransition();
  return (
    <div role="status" className="sticky top-16 z-20 -mx-4 mb-4 flex flex-col gap-2 bg-[#141012] px-4 py-2.5 text-white sm:-mx-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:top-[72px] lg:mx-0 lg:rounded-2xl">
      <p className="min-w-0 text-[13.5px] leading-relaxed">
        <span className="font-semibold">{admin}</span> (Admin) က <span className="font-semibold">{shop}</span> ကို ဆိုင်ရှင်အဖြစ် ဝင်ကြည့်နေတယ်။{" "}
        <span className="whitespace-nowrap opacity-70">
          <span className="num">{until}</span> မှာ အလိုလို ထွက်မယ်။
        </span>
      </p>
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={() => start(() => stopViewingAsOwner())}
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-4 text-[14px] font-semibold text-[#141012] transition-colors hover:bg-pink-50 disabled:cursor-wait disabled:opacity-80"
      >
        {pending ? <Spinner className="h-4 w-4" /> : null}
        Admin ကို ပြန်သွားမယ်
      </button>
    </div>
  );
}
