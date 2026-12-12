import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { requireShop } from "@/lib/session";
import { receiptInfo } from "@/lib/shop-settings";
import { PrinterGuide } from "./guide";

export const metadata: Metadata = { title: "Printer — EasyPOS" };

/* Test the receipt printer: one Test Print button, then plain-language fixes
   if it didn't come out. One-click printing (Chrome --kiosk-printing) is
   tucked away at the bottom. Open to every staff member. */
export default function PrinterPage() {
  return (
    <Suspense fallback={<GuideSkeleton />}>
      <Body />
    </Suspense>
  );
}

async function Body() {
  const { shop } = await requireShop();
  const paper = receiptInfo(shop).paper;
  return <PrinterGuide paper={paper === "58" ? "58" : paper === "a4" || paper === "a5" ? "a4" : "80"} />;
}

function GuideSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-xl space-y-4">
      <Skeleton className="h-[440px] w-full rounded-3xl" />
      <Skeleton className="h-14 w-full rounded-3xl" />
    </div>
  );
}
