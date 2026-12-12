import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { InvoiceBar } from "@/app/_components/print/invoice-bar";
import { InvoiceDocument } from "@/app/_components/print/invoice-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { invoiceNo } from "@/lib/invoice-format";
import { getInvoice } from "@/lib/invoices";
import { requireAdmin } from "@/lib/session";
import { voidInvoice } from "../../(dashboard)/billing/actions";

export const metadata: Metadata = { title: "Invoice — EasyPOS Admin", robots: { index: false, follow: false } };

/* Staff view of one invoice: print / save as PDF, copy or share the owner's link. */
export default function AdminInvoicePage({ params }: PageProps<"/admin/invoices/[id]">) {
  return (
    <main className="pf-desk min-h-svh pb-10 print:bg-white print:pb-0">
      <style>{"@page { size: A4; margin: 14mm }"}</style>
      <Suspense fallback={<InvoiceSkeleton />}>
        <Body params={params} />
      </Suspense>
    </main>
  );
}

async function Body({ params }: { params: PageProps<"/admin/invoices/[id]">["params"] }) {
  const [, { id }] = await Promise.all([requireAdmin({ allow: "billing" }), params]);
  const inv = await getInvoice(id);
  if (!inv) notFound();
  const cancel = async () => {
    "use server";
    return voidInvoice(id);
  };
  return (
    <>
      <InvoiceBar title={`${invoiceNo(inv.number)} · ${inv.shopName}`} backHref="/admin/billing" shareUrl={`/invoice/${inv.token}`} onVoid={inv.status === "unpaid" ? cancel : undefined} />
      <div className="px-3 pt-4 sm:px-6 sm:pt-8 print:p-0">
        <InvoiceDocument inv={inv} />
      </div>
    </>
  );
}

function InvoiceSkeleton() {
  return (
    <div aria-busy="true" aria-label="Invoice ဖွင့်နေပါတယ်" className="mx-auto max-w-[210mm] space-y-4 px-3 pt-4 sm:px-6">
      <Skeleton className="h-12 w-full rounded-2xl" />
      <Skeleton className="h-[640px] w-full rounded-lg sm:h-[900px]" />
    </div>
  );
}
