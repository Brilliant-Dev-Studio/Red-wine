"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { setShopStatus } from "./shops/actions";

/** One-tap fix from the dashboard: turn a demo or suspended shop active. */
export function ActivateButton({ shopId, label }: { shopId: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={() =>
        start(async () => {
          await setShopStatus(shopId, "active");
          router.refresh();
        })
      }
      className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-emerald-600 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? <Spinner className="h-3.5 w-3.5" /> : null}
      {label}
    </button>
  );
}
