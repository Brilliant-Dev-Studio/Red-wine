"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { authClient } from "@/lib/auth-client";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function signOut() {
    setPending(true);
    await authClient.signOut();
    router.replace("/admin/login");
    router.refresh();
  }
  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      aria-busy={pending}
      aria-label="ထွက်မယ်"
      title="ထွက်မယ်"
      className={`grid place-items-center rounded-lg transition-colors hover:bg-pink-500 hover:text-white ${compact ? "h-11 w-11" : "h-11 px-4"}`}
    >
      {pending ? (
        <Spinner className="h-[18px] w-[18px]" />
      ) : (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
        </svg>
      )}
    </button>
  );
}
