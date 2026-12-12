import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { InvoiceBar } from "@/app/_components/print/invoice-bar";
import { InvoiceDocument } from "@/app/_components/print/invoice-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { invoiceNo } from "@/lib/invoice-format";
import { getInvoiceByToken } from "@/lib/invoices";

export const metadata: Metadata = { title: "Invoice — EasyPOS", robots: { index: false, follow: false } };

/* The link sent to a shop owner: no sign-in, the random token is the key. */
export default function PublicInvoicePage({ params }: PageProps<"/invoice/[token]">) {
  return (
    <main className="pf-desk min-h-svh pb-10 print:bg-white print:pb-0">
      <style>{"@page { size: A4; margin: 14mm }"}</style>
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="Invoice ဖွင့်နေပါတယ်" className="mx-auto max-w-[210mm] space-y-4 px-3 pt-4 sm:px-6">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-[640px] w-full rounded-lg sm:h-[900px]" />
          </div>
        }
      >
        <Body params={params} />
      </Suspense>
    </main>
  );
}

async function Body({ params }: { params: PageProps<"/invoice/[token]">["params"] }) {
  const { token } = await params;
  const inv = await getInvoiceByToken(token);
  if (!inv || inv.status === "void") notFound();
  return (
    <>
      <InvoiceBar title={`${invoiceNo(inv.number)} · ${inv.shopName}`} />
      <div className="px-3 pt-4 sm:px-6 sm:pt-8 print:p-0">
        <InvoiceDocument inv={inv} />
      </div>
    </>
  );
}
