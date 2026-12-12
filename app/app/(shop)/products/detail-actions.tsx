"use client";

import { useState } from "react";
import type { CatalogRow } from "@/lib/catalog-data";
import type { BusinessType } from "@/lib/db/schema";
import type { OptionLibrary } from "@/lib/option-library";
import { ConfirmDelete } from "./catalog-view";
import { ItemSheet } from "./item-form";

/** Edit / copy / delete buttons on the item detail page. */
export function DetailActions({
  item,
  businessType,
  categories,
  library,
  listHref,
  showCost = true,
}: {
  item: CatalogRow;
  businessType: BusinessType;
  categories: string[];
  library: OptionLibrary;
  listHref: string;
  showCost?: boolean;
}) {
  const [sheet, setSheet] = useState<null | "edit" | "copy">(null);
  const [del, setDel] = useState(false);
  const btn = "inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold ring-1 transition-colors";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => setDel(true)} className={`${btn} text-red-700 ring-red-200 hover:bg-red-50`} aria-label={`${item.name} ဖျက်မယ်`}>
        <Svg d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
        <span className="hidden sm:inline">ဖျက်မယ်</span>
      </button>
      <button type="button" onClick={() => setSheet("copy")} className={`${btn} bg-white ring-black/10 hover:bg-[#f6f4f5]`}>
        <Svg d="M9 9h10v11H9zM5 15V4h10" />
        ကော်ပီ
      </button>
      <button type="button" onClick={() => setSheet("edit")} className="btn-primary inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14.5px] font-semibold">
        <Svg d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
        ပြင်မယ်
      </button>
      {sheet ? <ItemSheet kind={item.kind} businessType={businessType} item={item} copy={sheet === "copy"} categories={categories} library={library} showCost={showCost} onClose={() => setSheet(null)} /> : null}
      {del ? <ConfirmDelete item={item} redirectTo={listHref} onClose={() => setDel(false)} /> : null}
    </div>
  );
}

function Svg({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
