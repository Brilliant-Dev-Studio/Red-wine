"use client";

import { useState } from "react";
import { EDIT_ICON, Svg, TRASH_ICON } from "../bits";
import { ConfirmDeleteCustomer, CustomerSheet, type CustomerForm } from "../customer-sheet";

export function DetailActions({ c }: { c: CustomerForm & { id: string } }) {
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setEdit(true)} className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
        <Svg d={EDIT_ICON} />
        ပြင်မယ်
      </button>
      <button type="button" onClick={() => setDel(true)} aria-label={`${c.name} ကို ဖျက်မယ်`} title="ဖျက်မယ်" className="grid h-11 w-11 place-items-center rounded-xl text-red-600 ring-1 ring-red-200 hover:bg-red-50">
        <Svg d={TRASH_ICON} />
      </button>
      {edit ? <CustomerSheet initial={c} onClose={() => setEdit(false)} /> : null}
      {del ? <ConfirmDeleteCustomer id={c.id} name={c.name} redirectTo="/app/customers" onClose={() => setDel(false)} /> : null}
    </>
  );
}
