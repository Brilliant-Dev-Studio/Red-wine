import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { has, requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { familyOf, isTransferTab, listTransfers, type TransferRow, type TransferTab } from "@/lib/transfers-data";
import { ARROW_IN, ARROW_OUT, StatusChip, Svg, transferNo, when } from "./bits";

export const metadata: Metadata = { title: "ပစ္စည်း လွှဲပြောင်း — EasyPOS" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function TransfersPage({ searchParams }: PageProps<"/app/transfers">) {
  return (
    <Suspense fallback={<TransfersSkeleton />}>
      <TransfersData searchParams={searchParams} />
    </Suspense>
  );
}

const TABS: { key: TransferTab; label: string }[] = [
  { key: "incoming", label: "လက်ခံရန်" },
  { key: "outgoing", label: "ပို့ထားတာ" },
  { key: "history", label: "မှတ်တမ်း" },
];

async function TransfersData({ searchParams }: { searchParams: PageProps<"/app/transfers">["searchParams"] }) {
  const [{ shop, actor }, sp] = await Promise.all([requireShop({ perm: "inventory" }), searchParams]);
  const family = await familyOf(shop);
  const m = shopMoney(shop);
  const showCost = has(actor, "viewCost");

  if (family.length < 2) {
    return (
      <div className="space-y-5">
        <Header canSend={false} />
        <div className="rounded-3xl bg-white px-6 py-12 text-center ring-1 ring-black/[.06]">
          <Icon3D name="store" size={56} className="mx-auto" />
          <p className="mt-4 text-[16px] font-semibold leading-normal">ဆိုင်ခွဲ မရှိသေးပါ</p>
          <p className="mx-auto mt-1 max-w-md text-[14px] leading-relaxed text-ink-dim">
            ပစ္စည်း လွှဲပြောင်းဖို့ ဆိုင် နှစ်ဆိုင် လိုပါတယ်။ ဆိုင်ခွဲ ဖွင့်ချင်ရင် EasyPOS ကို ဆက်သွယ်ပါ။
          </p>
        </div>
      </div>
    );
  }

  const { counts } = await listTransfers(shop.id, "incoming", 1);
  const tab: TransferTab = isTransferTab(one(sp.tab)) ? (one(sp.tab) as TransferTab) : counts.incoming || !counts.outgoing ? "incoming" : "outgoing";
  const page = Math.max(1, Math.floor(Number(one(sp.page))) || 1);
  const { rows, more } = await listTransfers(shop.id, tab, page);
  const href = (t: TransferTab, p = 1) => `/app/transfers?tab=${t}${p > 1 ? `&page=${p}` : ""}`;

  const tiles: { icon: Icon3DName; tint: string; label: string; value: string; hint: string }[] = [
    { icon: "package", tint: "bg-indigo-50", label: "လက်ခံရန်", value: String(counts.incoming), hint: "ဒီဆိုင်ကို ပို့ထားတာ" },
    { icon: "truck", tint: "bg-sky-50", label: "လမ်းမှာ", value: String(counts.outgoing), hint: "ဒီဆိုင်က ပို့ထားပြီး မရောက်သေး" },
    ...(showCost ? [{ icon: "money-bag" as const, tint: "bg-amber-50", label: "လမ်းမှာ တန်ဖိုး", value: m.fmt(counts.onTheWayCost), hint: "ဝယ်ဈေးနဲ့ တွက်" }] : []),
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      <Header canSend />

      <div className={`grid grid-cols-1 gap-3 ${showCost ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {tiles.map((t) => (
          <div key={t.label} className="flex items-center gap-4 rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${t.tint}`}>
              <Icon3D name={t.icon} size={32} />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold leading-normal text-ink-dim">{t.label}</p>
              <p className="num text-[22px] font-bold leading-tight">{t.value}</p>
              <p className="truncate text-[12px] leading-normal text-ink-dim">{t.hint}</p>
            </div>
          </div>
        ))}
      </div>

      <nav aria-label="လွှဲစာ အမျိုးအစား" className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.06] sm:inline-grid sm:w-auto">
        {TABS.map((t) => {
          const on = t.key === tab;
          const n = t.key === "incoming" ? counts.incoming : t.key === "outgoing" ? counts.outgoing : 0;
          return (
            <Link
              key={t.key}
              href={href(t.key)}
              aria-current={on ? "page" : undefined}
              className={`inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold transition-colors ${on ? "bg-pink-600 text-white" : "text-ink-dim hover:bg-[#f6f4f5] hover:text-pink-950"}`}
            >
              {t.label}
              {n ? <span className={`num grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] ${on ? "bg-white/25" : "bg-pink-100 text-pink-700"}`}>{n}</span> : null}
            </Link>
          );
        })}
      </nav>

      {rows.length ? (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <li key={r.id}>
              <TransferCard r={r} cost={showCost ? m.fmt(r.totalCost) : null} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-3xl bg-white px-6 py-12 text-center ring-1 ring-black/[.06]">
          <Icon3D name={tab === "history" ? "clipboard" : "package"} size={56} className="mx-auto" />
          <p className="mt-4 text-[15px] font-semibold leading-normal">
            {tab === "incoming" ? "လက်ခံစရာ မရှိပါ" : tab === "outgoing" ? "လမ်းမှာ ပစ္စည်း မရှိပါ" : "မှတ်တမ်း မရှိသေးပါ"}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[13.5px] leading-relaxed text-ink-dim">
            {tab === "incoming" ? "တခြားဆိုင်က ပို့လိုက်ရင် ဒီမှာ ပေါ်ပြီး ခေါင်းလောင်းမှာလည်း အသိပေးပါမယ်။" : "“ပစ္စည်း ပို့မယ်” နဲ့ ဆိုင်ခွဲတွေကြား ပစ္စည်း ရွှေ့နိုင်ပါတယ်။"}
          </p>
        </div>
      )}

      {page > 1 || more ? (
        <div className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={href(tab, page - 1)} className="inline-flex h-11 items-center rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-white">
              ← ရှေ့
            </Link>
          ) : (
            <span />
          )}
          {more ? (
            <Link href={href(tab, page + 1)} className="inline-flex h-11 items-center rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-white">
              နောက် →
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Header({ canSend }: { canSend: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] leading-[1.5] sm:text-[24px]">ပစ္စည်း လွှဲပြောင်း</h1>
        <p className="text-[13px] leading-[1.6] text-ink-dim">ဆိုင်ခွဲတွေကြား ပစ္စည်း ပို့မယ်၊ ရောက်လာတာ လက်ခံမယ်</p>
      </div>
      {canSend ? (
        <Link href="/app/transfers/new" className="btn-primary inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold max-sm:w-full">
          <Svg d="M12 5v14M5 12h14" />
          ပစ္စည်း ပို့မယ်
        </Link>
      ) : null}
    </div>
  );
}

function TransferCard({ r, cost }: { r: TransferRow; cost: string | null }) {
  return (
    <Link href={`/app/transfers/${r.id}`} className="flex h-full flex-col gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06] transition-shadow hover:shadow-[0_14px_30px_-18px_rgba(80,10,40,.35)] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="num text-[13px] font-bold text-ink-dim">လွှဲစာ {transferNo(r.no)}</span>
        <StatusChip status={r.status} />
      </div>
      <p className="flex min-w-0 items-center gap-2 text-[15.5px] font-semibold leading-normal">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${r.incoming ? "bg-teal-50 text-teal-700" : "bg-indigo-50 text-indigo-700"}`}>
          <Svg d={r.incoming ? ARROW_IN : ARROW_OUT} className="h-4 w-4" />
        </span>
        <span className="min-w-0 truncate">
          {r.incoming ? `${r.other} က ပို့တာ` : `${r.other} ကို ပို့တာ`}
        </span>
      </p>
      <p className="line-clamp-2 text-[13.5px] leading-relaxed text-ink-dim">
        {r.preview}
        {r.lines > 3 ? ` နဲ့ တခြား ${r.lines - 3} မျိုး` : ""}
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-black/[.05] pt-3 text-[12.5px] leading-normal text-ink-dim">
        <span className="num font-semibold text-pink-950">
          {r.lines} မျိုး · {r.totalQty} ခု
        </span>
        {cost ? <span className="num">{cost}</span> : null}
        {r.short > 0 ? <span className="num font-semibold text-red-700">{r.short} ခု လိုနေ</span> : null}
        <span className="ml-auto whitespace-nowrap">{when(r.doneAt ?? r.sentAt)}</span>
      </div>
    </Link>
  );
}

function TransfersSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-12 w-52 rounded-xl" />
        <Skeleton className="h-12 w-40 rounded-full max-sm:hidden" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[92px] rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-[52px] w-full rounded-2xl sm:w-[340px]" />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-[170px] rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
