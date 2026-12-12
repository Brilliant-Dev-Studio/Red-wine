"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Spinner } from "@/app/_components/ui/spinner";

const btn = "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-70";
const ghost = `${btn} ring-1 ring-black/10 hover:bg-[#f4f1f2]`;
const noop = () => () => {};

/**
 * Screen-only toolbar above an invoice: back, Save as PDF / Print, and (for
 * staff) the owner's link to copy or share, plus cancelling an unpaid one.
 */
export function InvoiceBar({
  title,
  backHref,
  shareUrl,
  onVoid,
}: {
  title: string;
  backHref?: string;
  /** Path of the public link, e.g. /invoice/abc; made absolute in the browser. */
  shareUrl?: string;
  onVoid?: () => Promise<{ ok: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  // Web Share (phones): server and first paint say no, so hydration matches.
  const canShare = useSyncExternalStore(noop, () => "share" in navigator, () => false);

  const abs = () => (shareUrl ? new URL(shareUrl, window.location.origin).toString() : "");
  async function copy() {
    await navigator.clipboard.writeText(abs());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  async function share() {
    try {
      await navigator.share({ title, url: abs() });
    } catch {
      // closed the share sheet
    }
  }
  function cancel() {
    if (!onVoid) return;
    if (!sure) return setSure(true);
    start(async () => {
      const r = await onVoid();
      if (!r.ok) setErr(r.error ?? "မလုပ်နိုင်ပါ။");
      setSure(false);
      router.refresh();
    });
  }

  return (
    <div className="sticky top-0 z-10 border-b border-black/[.06] bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-[210mm] flex-wrap items-center gap-2 px-3 py-2.5 sm:px-4">
        {backHref ? (
          <Link href={backHref} className={`${ghost} w-11 px-0`} aria-label="နောက်သို့" title="နောက်သို့">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </Link>
        ) : null}
        <p className="num min-w-0 flex-1 truncate text-[15px] font-semibold">{title}</p>
        <button type="button" onClick={() => window.print()} className={`${btn} btn-primary`}>
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          </svg>
          PDF / Print
        </button>
        {shareUrl ? (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {canShare ? (
              <button type="button" onClick={share} className={`${ghost} flex-1 sm:flex-none`}>
                ပို့မယ်
              </button>
            ) : null}
            <button type="button" onClick={copy} className={`${ghost} flex-1 sm:flex-none`}>
              {copied ? "Copy ပြီး ✓" : "Link copy"}
            </button>
            {onVoid ? (
              <button type="button" onClick={cancel} disabled={pending} aria-busy={pending} className={`${ghost} flex-1 text-red-700 sm:flex-none`}>
                {pending ? <Spinner className="h-4 w-4" /> : null}
                {sure ? "သေချာလား? ပယ်မယ်" : "ပယ်မယ်"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {err ? <p className="mx-auto max-w-[210mm] px-4 pb-2 text-[13px] text-red-700">{err}</p> : null}
    </div>
  );
}
