import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { requireOwner } from "@/lib/session";
import { ShopSignOut } from "../sign-out";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Password ပြောင်းမယ် — EasyPOS" };

/* Outside the (shop) group on purpose: owners with a temporary password are
   sent here and can't open anything else until they pick their own. */
export default function PasswordPage() {
  return (
    <main className="lp flex min-h-svh flex-1 items-center justify-center bg-[#faf8f6] px-5 py-12 text-pink-950">
      <div className="w-full max-w-[420px]">
        <Link href="/app" className="text-[22px] font-bold">
          <span className="text-pink-500">easy</span>POS
        </Link>
        <Suspense
          fallback={
            <div aria-busy="true" className="mt-8 space-y-5">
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
  const { session, shop } = await requireOwner({ allowPasswordChange: true });
  const forced = !!session.user.mustChangePassword;
  return (
    <>
      <h1 className="mt-8 text-[clamp(1.5rem,2.4vw,1.9rem)]">{forced ? "Password အသစ် သတ်မှတ်ပါ" : "Password ပြောင်းမယ်"}</h1>
      <p className="mt-1 text-[15px] leading-relaxed text-ink-dim">
        {forced ? (
          <>
            <b className="text-pink-950">{shop.name}</b> အတွက် ယာယီ password နဲ့ ဝင်ထားပါတယ်။ ဆက်မသုံးခင် ကိုယ်ပိုင် password ပြောင်းပါ။
          </>
        ) : (
          "ပြောင်းပြီးရင် တခြား device တွေကနေ logout ဖြစ်သွားပါမယ်။"
        )}
      </p>
      <PasswordForm forced={forced} />
      <div className="mt-6 flex justify-center">
        {forced ? (
          <ShopSignOut />
        ) : (
          <Link href="/app" className="inline-flex h-11 items-center px-3 text-[14px] font-semibold text-ink-dim hover:text-pink-600">
            ← နောက်သို့
          </Link>
        )}
      </div>
    </>
  );
}
