import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PasswordForm } from "@/app/app/password/password-form";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { requireAdmin } from "@/lib/session";
import { SignOutButton } from "../(dashboard)/sign-out-button";
import { changeAdminPassword } from "./actions";

export const metadata: Metadata = { title: "Password ပြောင်းမယ် — Admin", robots: { index: false, follow: false } };

/* Outside the dashboard group on purpose: an admin on a temporary password is
   sent here and can't open anything else until they pick their own. */
export default function AdminPasswordPage() {
  return (
    <main className="lp flex min-h-svh flex-1 items-center justify-center bg-[#faf8f6] px-5 py-12 text-pink-950">
      <div className="w-full max-w-[420px]">
        <Suspense
          fallback={
            <div aria-busy="true" className="space-y-5">
              <Skeleton className="h-8 w-56" />
              <Skeleton className="h-4 w-72" />
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-[52px] w-full rounded-2xl" />
              ))}
              <Skeleton className="h-[52px] w-full rounded-full" />
            </div>
          }
        >
          <Body />
        </Suspense>
      </div>
    </main>
  );
}

async function Body() {
  const { user } = await requireAdmin({ allowPasswordChange: true, allow: "billing" });
  const forced = !!user.mustChangePassword;
  return (
    <>
      <p className="text-[13px] font-semibold uppercase tracking-wide text-ink-dim">Admin</p>
      <h1 className="mt-1 text-[clamp(1.5rem,2.4vw,1.9rem)]">{forced ? "Password အသစ် သတ်မှတ်ပါ" : "Password ပြောင်းမယ်"}</h1>
      <p className="mt-1 text-[15px] leading-relaxed text-ink-dim">
        {forced ? "ယာယီ password နဲ့ ဝင်ထားပါတယ်။ ဆက်မသုံးခင် ကိုယ်ပိုင် password ပြောင်းပါ။" : "ပြောင်းပြီးရင် တခြား device တွေကနေ logout ဖြစ်သွားပါမယ်။"}
      </p>
      <PasswordForm forced={forced} onSave={changeAdminPassword} />
      <div className="mt-6 flex justify-center">
        {forced ? (
          <SignOutButton />
        ) : (
          <Link href="/admin/admins" className="inline-flex h-11 items-center px-3 text-[14px] font-semibold text-ink-dim hover:text-pink-600">
            ← နောက်သို့
          </Link>
        )}
      </div>
    </>
  );
}
