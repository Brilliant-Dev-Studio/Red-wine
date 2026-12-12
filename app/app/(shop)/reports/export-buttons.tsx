"use client";

import Link from "next/link";
import { useState } from "react";
import { Spinner } from "@/app/_components/ui/spinner";

const btn =
  "inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[14px] font-semibold text-pink-700 ring-1 ring-black/10 hover:bg-pink-50 disabled:cursor-wait";

/* Whole-report downloads for the chosen range: an Excel workbook (one sheet
   per table, built on the server) and an A4 page to print or save as PDF. */
export function ExportButtons({ query }: { query: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function excel() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(`/app/reports/export?${query}`, { cache: "no-store" });
      if (!res.ok || !res.headers.get("content-type")?.includes("spreadsheet")) throw new Error(String(res.status));
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "report.xlsx";
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>a]:flex-1 max-sm:[&>button]:flex-1">
      <button type="button" onClick={excel} disabled={busy} aria-busy={busy || undefined} className={btn}>
        {busy ? (
          <Spinner className="h-[18px] w-[18px]" />
        ) : (
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z" />
            <path d="M14 3v6h6M9 13l4 5M13 13l-4 5" />
          </svg>
        )}
        Excel
      </button>
      <Link href={`/app/print/report?${query}`} className={btn}>
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z" />
          <path d="M14 3v6h6M9 15h6M9 18h4" />
        </svg>
        PDF
      </Link>
      {failed ? (
        <p role="alert" className="text-[13px] leading-normal text-red-700 max-sm:basis-full">
          ဒေါင်းလို့ မရဘူး၊ ပြန်စမ်းပါ
        </p>
      ) : null}
    </div>
  );
}
