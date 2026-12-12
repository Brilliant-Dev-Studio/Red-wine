import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { has, requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { getTransfer } from "@/lib/transfers-data";
import { ARROW_OUT, StatusChip, Svg, transferNo, when } from "../bits";
import { CancelButton, ReceiveForm } from "./actions-ui";

export const metadata: Metadata = { title: "လွှဲစာ — EasyPOS" };

export default function TransferPage({ params }: PageProps<"/app/transfers/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<"/app/transfers/[id]">["params"] }) {
  const [{ shop, actor }, { id }] = await Promise.all([requireShop({ perm: "inventory" }), params]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTransfer(shop.id, id);
  if (!t) notFound();
  const m = shopMoney(shop);
  const showCost = has(actor, "viewCost");
  const receiving = t.incoming && t.status === "sent";
  const short = t.lines.reduce((n, l) => n + (l.receivedQty === null ? 0 : l.qty - l.receivedQty), 0);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/app/transfers?tab=${t.status === "sent" ? (t.incoming ? "incoming" : "outgoing") : "history"}`} aria-label="နောက်သို့" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-dim ring-1 ring-black/[.06] hover:bg-white">
          <Svg d="M15 6l-6 6 6 6" />
        </Link>
        <h1 className="num min-w-0 flex-1 text-[22px] leading-[1.5] sm:text-[24px]">လွှဲစာ {transferNo(t.no)}</h1>
        <Link
          href={`/app/print/transfer/${t.id}`}
          className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-white"
        >
          <Svg d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
          Print
        </Link>
      </div>

      {/* route + status */}
      <section className="rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusChip status={t.status} />
          <span className="num text-[13px] text-ink-dim">
            {t.lines.length} မျိုး · {t.totalQty} ခု{showCost ? ` · ${m.fmt(t.totalCost)}` : ""}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
          <Place label="ပို့တဲ့ဆိုင်" name={t.fromName} me={!t.incoming} />
          <span className="grid h-10 w-10 place-items-center rounded-full bg-pink-50 text-pink-700">
            <Svg d={ARROW_OUT} />
          </span>
          <Place label="လက်ခံမယ့်ဆိုင်" name={t.toName} me={t.incoming} />
        </div>
        <dl className="mt-4 grid gap-x-6 gap-y-2 border-t border-black/[.05] pt-4 text-[13.5px] leading-normal sm:grid-cols-2">
          <Fact k="ပို့သူ" v={`${t.sentBy} · ${when(t.sentAt)}`} />
          {t.receivedAt ? <Fact k="လက်ခံသူ" v={`${t.receivedBy ?? "—"} · ${when(t.receivedAt)}`} /> : null}
          {t.cancelledAt ? <Fact k="ပယ်ဖျက်သူ" v={`${t.cancelledBy ?? "—"} · ${when(t.cancelledAt)}`} /> : null}
          {t.note ? <Fact k="မှတ်ချက်" v={t.note} /> : null}
          {t.receiveNote ? <Fact k="လက်ခံ မှတ်ချက်" v={t.receiveNote} /> : null}
        </dl>
        {t.status === "received" && short > 0 ? (
          <p className="mt-4 flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-semibold leading-normal text-red-800">
            <Svg d="M12 3l9 16H3zM12 10v4M12 17h.01" className="mt-0.5 h-[18px] w-[18px]" />
            <span className="num">ပို့တာထက် {short} ခု လိုပြီး ရောက်တယ်။ လမ်းမှာ ပျောက် / ပျက် ဖြစ်နိုင်ပါတယ်။</span>
          </p>
        ) : null}
        {t.status === "sent" && !t.incoming ? (
          <p className="mt-4 rounded-2xl bg-sky-50 px-4 py-3 text-[13.5px] leading-relaxed text-sky-900">
            {t.toName} က လက်ခံတဲ့အထိ လမ်းမှာ အဖြစ် ပြထားမယ်။ မပို့ဖြစ်တော့ရင် ပယ်ဖျက်လို့ရပြီး ပစ္စည်းတွေ ဒီဆိုင် လက်ကျန်ထဲ ပြန်ဝင်မယ်။
          </p>
        ) : null}
      </section>

      {receiving ? (
        <ReceiveForm
          id={t.id}
          lines={t.lines.map((l) => ({
            id: l.id,
            name: l.name,
            variant: l.variant,
            unit: l.unit,
            qty: l.qty,
            imageUrl: l.imageUrl,
            match: l.match ? { name: l.match.name, variant: l.match.variant, stock: l.match.stock } : null,
            canCreate: l.canCreate,
          }))}
        />
      ) : (
        <section aria-labelledby="lines-h" className="rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-6">
          <h2 id="lines-h" className="text-[15px] font-semibold leading-normal">
            ပစ္စည်း စာရင်း
          </h2>
          <ul className="mt-3 divide-y divide-black/[.05]">
            {t.lines.map((l) => {
              const lost = l.receivedQty === null ? 0 : l.qty - l.receivedQty;
              return (
                <li key={l.id} className="flex items-center gap-3 py-3">
                  <ItemThumb src={l.imageUrl} name={l.name} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium leading-normal">{l.name}</span>
                    <span className="num block text-[12.5px] leading-normal text-ink-dim">
                      {l.variant ? `${l.variant} · ` : ""}
                      {showCost ? `${m.fmt(l.unitCost)} / ${l.unit}` : l.unit}
                    </span>
                  </span>
                  <span className="num shrink-0 text-right text-[14px] leading-normal">
                    <span className="block font-semibold">
                      {l.qty} {l.unit}
                    </span>
                    {l.receivedQty !== null ? (
                      <span className={`block text-[12.5px] ${lost ? "font-semibold text-red-700" : "text-emerald-700"}`}>{lost ? `ရောက် ${l.receivedQty} · လို ${lost}` : "အကုန် ရောက်"}</span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
          {t.status === "sent" && !t.incoming ? (
            <div className="mt-4 border-t border-black/[.05] pt-4">
              <CancelButton id={t.id} />
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}

function Place({ label, name, me }: { label: string; name: string; me: boolean }) {
  return (
    <div className={`min-w-0 rounded-2xl px-3 py-2.5 sm:px-4 ${me ? "bg-pink-50/70 ring-1 ring-pink-100" : "bg-[#faf8f9]"}`}>
      <p className="text-[12px] font-semibold leading-normal text-ink-dim">
        {label}
        {me ? " (ဒီဆိုင်)" : ""}
      </p>
      <p className="truncate text-[15px] font-semibold leading-normal">{name}</p>
    </div>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex min-w-0 gap-2">
      <dt className="shrink-0 whitespace-nowrap text-ink-dim">{k}</dt>
      <dd className="min-w-0 break-words font-medium">{v}</dd>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <Skeleton className="h-12 w-56 rounded-xl" />
      <Skeleton className="h-[230px] w-full rounded-3xl" />
      <Skeleton className="h-[360px] w-full rounded-3xl" />
    </div>
  );
}
