"use client";

import { useEffect, useState, useTransition } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { saveTicket } from "../queue/actions";
import { CustomerPick, type Customer } from "./pay-sheet";
import type { Line, OpenTicket } from "./pos";

/** Put the cart on the queue board as a ticket (or save changes to one). */
export function QueueSheet({
  lines,
  ticket,
  customers,
  onClose,
  onSaved,
}: {
  lines: Line[];
  ticket: OpenTicket | null;
  customers: Customer[];
  onClose: () => void;
  onSaved: (number: number) => void;
}) {
  const [cust, setCust] = useState<Customer | null>(customers.find((c) => c.id === ticket?.customerId) ?? null);
  const [name, setName] = useState(ticket?.name ?? "");
  const [note, setNote] = useState(ticket?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);

  const noStaff = lines.filter((l) => l.service && !l.staffId).length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    start(async () => {
      const res = await saveTicket({
        id: ticket?.id ?? null,
        lines: lines.map((l) => ({ itemId: l.itemId, variantId: l.variantId, unitId: l.unitId, qty: l.qty, staffId: l.staffId })),
        customerId: cust?.id ?? null,
        name,
        note,
      });
      if (!res.ok) return setError(res.error);
      onSaved(res.number);
    });
  }

  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="queue-title">
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <form onSubmit={submit} className="rise-in relative flex max-h-[92svh] w-full flex-col rounded-t-[28px] bg-white sm:max-w-[480px] sm:rounded-[28px]">
        <div className="flex items-center gap-2 border-b border-black/[.06] px-5 py-3">
          <h2 id="queue-title" className="flex-1 text-[17px]">
            {ticket ? <span className="num">Ticket #{ticket.number} သိမ်းမယ်</span> : "Queue ထဲ ထည့်မယ်"}
          </h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f6f4f5]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <CustomerPick customers={customers} value={cust} onChange={setCust} newCust={null} setNewCust={() => {}} required={false} hideNew />
          {!cust ? (
            <div>
              <label htmlFor="q-name" className="mb-1.5 block text-[13.5px] font-semibold">
                ဒါမှမဟုတ် ခေါ်မယ့် နာမည် <span className="font-normal text-ink-dim">(ဧည့်သည်)</span>
              </label>
              <input
                id="q-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ဥပမာ — မမ အင်္ကျီအနီ"
                autoComplete="off"
                className="h-12 w-full rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
              />
            </div>
          ) : null}
          <div>
            <label htmlFor="q-note" className="mb-1.5 block text-[13.5px] font-semibold">
              မှတ်ချက် <span className="font-normal text-ink-dim">(မထည့်လည်း ရ)</span>
            </label>
            <textarea
              id="q-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="ဆံပင်အရောင်၊ ဖုန်းမော်ဒယ်၊ ပြင်ရမယ့် အချက်…"
              className="w-full resize-none rounded-xl bg-[#f6f4f5] px-3 py-2.5 text-[16px] leading-relaxed outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
            />
          </div>
          {noStaff ? (
            <p className="rounded-2xl bg-amber-50 px-4 py-2.5 text-[13.5px] text-amber-900">
              ဝန်ဆောင်မှု <span className="num">{noStaff}</span> ခုမှာ ဝန်ထမ်း မရွေးရသေးပါ — နောက်မှ ရွေးလို့ ရပါတယ်။
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
              {error}
            </p>
          ) : null}
        </div>

        <div className="border-t border-black/[.06] px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:cursor-wait disabled:opacity-80"
          >
            {pending ? <Spinner className="h-5 w-5" /> : null}
            {pending ? "သိမ်းနေပါတယ်…" : ticket ? "သိမ်းမယ်" : "Queue ထဲ ထည့်မယ်"}
          </button>
        </div>
      </form>
    </div>
  );
}
