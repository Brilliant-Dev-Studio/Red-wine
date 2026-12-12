"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Spinner } from "@/app/_components/ui/spinner";
import type { CategoryCard } from "@/lib/categories-data";
import { useMoney } from "@/app/_components/money";
import { deleteCategory, saveCategory } from "./actions";

type Dialog = { mode: "edit"; card: CategoryCard | null } | { mode: "delete"; card: CategoryCard };

export function CategoriesView({ cards, total, showValue }: { cards: CategoryCard[]; total: number; showValue: boolean }) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const named = cards.filter((c) => c.id);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">အုပ်စုများ</h1>
          <p className="text-[13.5px] leading-[1.6] text-ink-dim">
            အုပ်စု <span className="num font-semibold text-pink-950">{named.length}</span> ခု · ပစ္စည်း/ဝန်ဆောင်မှု <span className="num font-semibold text-pink-950">{total}</span> ခု
          </p>
        </div>
        <button type="button" onClick={() => setDialog({ mode: "edit", card: null })} className="btn-primary inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold max-sm:w-full">
          <span aria-hidden className="text-[20px] leading-none">
            +
          </span>
          အုပ်စု ထည့်မယ်
        </button>
      </div>

      {cards.length ? (
        <ul className="grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((c) => (
            <li key={c.id ?? "none"}>
              <Card c={c} showValue={showValue} onEdit={() => setDialog({ mode: "edit", card: c })} onDelete={() => setDialog({ mode: "delete", card: c })} />
            </li>
          ))}
        </ul>
      ) : (
        <section className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
          <Icon3D name="package" size={56} />
          <h2 className="mt-3 text-[17px] leading-[1.6]">အုပ်စု မရှိသေးပါ</h2>
          <p className="mt-1 max-w-md text-[14px] leading-[1.7] text-ink-dim">“ကော်ဖီ”၊ “အချိုရည်” လို အုပ်စုတွေ ခွဲထားရင် ရှာရလွယ်ပြီး ဘယ်အုပ်စု ရောင်းကောင်းလဲ မြင်ရမယ်။</p>
        </section>
      )}

      {dialog?.mode === "edit" ? (
        <EditDialog
          card={dialog.card}
          onClose={() => setDialog(null)}
          onDone={(msg) => {
            setDialog(null);
            setToast(msg);
          }}
        />
      ) : null}
      {dialog?.mode === "delete" ? (
        <DeleteDialog
          card={dialog.card}
          onClose={() => setDialog(null)}
          onDone={(msg) => {
            setDialog(null);
            setToast(msg);
          }}
        />
      ) : null}

      {toast ? (
        <div role="status" className="fade-in fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] mx-auto w-fit max-w-[90vw] rounded-full bg-[#141012] px-5 py-3 text-[14px] font-semibold text-white shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function Card({ c, showValue, onEdit, onDelete }: { c: CategoryCard; showValue: boolean; onEdit: () => void; onDelete: () => void }) {
  const m = useMoney();
  const count = c.products + c.services;
  const href = `/app/${c.services && !c.products ? "services" : "products"}?cat=${c.id ?? "none"}`;
  return (
    <article className={`flex h-full flex-col rounded-3xl bg-white p-4 sm:p-5 ${c.id ? "ring-1 ring-black/[.06]" : "border-2 border-dashed border-black/10 bg-[#fcfbfb]"}`}>
      <div className="flex items-start gap-3">
        {/* up to four item photos */}
        <Link href={href} className="grid h-[72px] w-[72px] shrink-0 grid-cols-2 gap-1 rounded-2xl bg-[#f6f4f5] p-1" aria-label={`${c.name} ထဲက ပစ္စည်းတွေ ကြည့်မယ်`}>
          {c.thumbs.length ? (
            [0, 1, 2, 3].map((i) =>
              c.thumbs[i] ? <ItemThumb key={i} src={c.thumbs[i].imageUrl} name={c.thumbs[i].name} size={30} className="rounded-lg" /> : <span key={i} className="rounded-lg bg-white/70" />,
            )
          ) : (
            <span className="col-span-2 row-span-2 grid place-items-center">
              <Icon3D name="package" size={36} />
            </span>
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-[16.5px] font-bold leading-[1.5]">{c.name}</h2>
          <p className="num text-[13px] leading-[1.6] text-ink-dim">
            {c.products ? `ကုန်ပစ္စည်း ${c.products}` : ""}
            {c.products && c.services ? " · " : ""}
            {c.services ? `ဝန်ဆောင်မှု ${c.services}` : ""}
            {!count ? "ပစ္စည်း မရှိသေးပါ" : ""}
          </p>
          {c.low ? (
            <Link href={`/app/inventory`} className="mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-[12px] font-semibold text-amber-800">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
              </svg>
              Stock နည်း <span className="num">{c.low}</span>
            </Link>
          ) : null}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-[#faf7f8] px-3 py-2">
          <dt className="text-[12px] leading-[1.6] text-ink-dim">ရက် ၃၀ ရောင်းရ</dt>
          <dd className="num text-[16px] font-bold">
            {m.fmt(c.sold30)} <span className="text-[11.5px] font-semibold text-ink-dim">{m.unit}</span>
          </dd>
        </div>
        <div className="rounded-2xl bg-[#faf7f8] px-3 py-2">
          <dt className="text-[12px] leading-[1.6] text-ink-dim">{showValue ? "Stock တန်ဖိုး" : "လက်ကျန်"}</dt>
          <dd className="num text-[16px] font-bold">
            {showValue ? (
              <>
                {m.fmt(c.stockValue)} <span className="text-[11.5px] font-semibold text-ink-dim">{m.unit}</span>
              </>
            ) : (
              <>
                {fmtQty(c.stock)} <span className="text-[11.5px] font-semibold text-ink-dim">ခု</span>
              </>
            )}
          </dd>
        </div>
      </dl>

      {c.optionSets.length ? (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[12.5px]">
          <span className="text-ink-dim">Option ချိတ်ထား:</span>
          {c.optionSets.map((o) => (
            <Link key={o.id} href="/app/products/options" className="whitespace-nowrap rounded-full bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-800 hover:bg-sky-100">
              {o.name}
            </Link>
          ))}
        </p>
      ) : null}

      <div className="mt-auto flex items-center gap-2 pt-4">
        <Link href={href} className="inline-flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-xl text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
          ပစ္စည်း ကြည့်မယ် <span className="num ml-1 text-ink-dim">({count})</span>
        </Link>
        {c.id ? (
          <>
            <button type="button" onClick={onEdit} aria-label={`${c.name} နာမည် ပြောင်းမယ်`} title="နာမည် ပြောင်းမယ်" className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim ring-1 ring-black/10 hover:bg-[#f6f4f5] hover:text-pink-700">
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
              </svg>
            </button>
            <button type="button" onClick={onDelete} aria-label={`${c.name} ဖျက်မယ်`} title="ဖျက်မယ်" className="grid h-11 w-11 place-items-center rounded-xl text-red-600 ring-1 ring-black/10 hover:bg-red-50">
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
              </svg>
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}

/** Stock counts — not money. */
const fmtQty = (n: number) => new Intl.NumberFormat("en-US").format(n);

function useEscape(onClose: () => void, pending: boolean) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);
}

function Modal({ title, onClose, pending, children }: { title: string; onClose: () => void; pending: boolean; children: React.ReactNode }) {
  useEscape(onClose, pending);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <div className="rise-in relative w-full rounded-t-[28px] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:max-w-[440px] sm:rounded-[28px] sm:pb-5">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="min-w-0 flex-1 text-[17px] leading-[1.6]">{title}</h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f6f4f5]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EditDialog({ card, onClose, onDone }: { card: CategoryCard | null; onClose: () => void; onDone: (msg: string) => void }) {
  const [name, setName] = useState(card?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    start(async () => {
      const res = await saveCategory({ id: card?.id ?? null, name });
      if (!res.ok) return setError(res.error);
      onDone(card ? "နာမည် ပြောင်းပြီးပါပြီ" : "အုပ်စု ထည့်ပြီးပါပြီ");
    });
  }
  return (
    <Modal title={card ? "အုပ်စု နာမည် ပြောင်းမယ်" : "အုပ်စု အသစ်"} onClose={onClose} pending={pending}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-[13.5px] font-semibold">နာမည်</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            maxLength={40}
            autoComplete="off"
            placeholder="ဥပမာ — အချိုရည်"
            aria-invalid={!!error}
            className="h-12 w-full rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-red-400"
          />
        </label>
        {card && card.products + card.services ? <p className="text-[13px] leading-[1.6] text-ink-dim">ဒီအုပ်စုထဲက ပစ္စည်း {card.products + card.services} ခုလုံး နာမည်အသစ်နဲ့ ပြမယ်။</p> : null}
        {error ? (
          <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={pending} aria-busy={pending} className="btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold disabled:opacity-80">
          {pending ? <Spinner className="h-5 w-5" /> : null}
          {pending ? "သိမ်းနေပါတယ်…" : "သိမ်းမယ်"}
        </button>
      </form>
    </Modal>
  );
}

function DeleteDialog({ card, onClose, onDone }: { card: CategoryCard; onClose: () => void; onDone: (msg: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const count = card.products + card.services;
  return (
    <Modal title={`“${card.name}” ဖျက်မလား`} onClose={onClose} pending={pending}>
      <p className="text-[14px] leading-[1.7] text-ink-dim">
        {count ? `ထဲက ပစ္စည်း ${count} ခု မပျက်ပါ — “အုပ်စု မရှိ” ထဲ ရောက်သွားမယ်။` : "ဒီအုပ်စုထဲ ပစ္စည်း မရှိပါ။"}
        {card.optionSets.length ? ` ချိတ်ထားတဲ့ Option (${card.optionSets.map((o) => o.name).join("၊ ")}) ကလည်း ဒီအုပ်စုအတွက် အလိုလို မဖြည့်တော့ပါ။` : ""}
      </p>
      {error ? (
        <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
          {error}
        </p>
      ) : null}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={onClose} disabled={pending} className="h-12 rounded-2xl text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
          မဖျက်တော့ဘူး
        </button>
        <button
          type="button"
          disabled={pending}
          aria-busy={pending}
          onClick={() =>
            start(async () => {
              const res = await deleteCategory(card.id!);
              if (!res.ok) return setError(res.error);
              onDone("ဖျက်ပြီးပါပြီ");
            })
          }
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-red-600 text-[15px] font-semibold text-white hover:bg-red-700 disabled:opacity-80"
        >
          {pending ? <Spinner className="h-5 w-5" /> : null}
          ဖျက်မယ်
        </button>
      </div>
    </Modal>
  );
}
