/** Opens the printable receipt / invoice in a new tab (paper picked there). */
export function PrintButton({ id }: { id: string }) {
  return (
    <a
      href={`/app/print/${id}`}
      target="_blank"
      rel="noopener"
      className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z" />
      </svg>
      ပြေစာ Print
    </a>
  );
}

/** Opens the delivery label (100×150 or 80mm) for this order in a new tab. */
export function LabelButton({ id }: { id: string }) {
  return (
    <a
      href={`/app/print/${id}?doc=label`}
      target="_blank"
      rel="noopener"
      className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M7.5 10.5l9-5" />
      </svg>
      ပို့ဆောင်ရေး Label
    </a>
  );
}

/** Opens the receipt in a new tab that saves itself as a picture (Viber / Messenger) or a PDF. */
export function SaveButton({ id, kind }: { id: string; kind: "png" | "pdf" }) {
  return (
    <a
      href={`/app/print/${id}?save=${kind}`}
      target="_blank"
      rel="noopener"
      title={kind === "png" ? "Viber / Messenger ပို့ဖို့" : "Email / file အဖြစ် ပို့ဖို့"}
      className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={kind === "png" ? "M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 16l5-5 4 4 3-3 4 4M15 9h.01" : "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4"} />
      </svg>
      {kind === "png" ? "ပုံ သိမ်းမယ်" : "PDF သိမ်းမယ်"}
    </a>
  );
}
