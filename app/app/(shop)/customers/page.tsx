import type { Metadata } from "next";
import { Suspense } from "react";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { listCustomers } from "@/lib/customers-data";
import { requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { CustomersView } from "./customers-view";

export const metadata: Metadata = { title: "ဖောက်သည်များ — Orange POS" };

export default function CustomersPage() {
  return (
    <Suspense fallback={<CustomersSkeleton />}>
      <Customers />
    </Suspense>
  );
}

async function Customers() {
  const { shop } = await requireShop({ perm: "customers" });
  const m = shopMoney(shop);
  const rows = await listCustomers(shop.id);
  const owed = rows.reduce((t, r) => t + r.due, 0);
  const owing = rows.filter((r) => r.due > 0).length;
  const fresh = rows.filter((r) => r.isNew).length;
  const buyers = rows.filter((r) => r.orders > 0);
  const avg = buyers.length ? Math.round(buyers.reduce((t, r) => t + r.spent, 0) / buyers.reduce((t, r) => t + r.orders, 0)) : 0;
  const back = buyers.filter((r) => r.orders >= 2).length;

  return (
    <CustomersView rows={rows}>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile icon="people" tint="bg-sky-50" label="ဖောက်သည်" value={String(rows.length)} unit="ယောက်" sub={fresh ? `30 ရက်အတွင်း အသစ် ${fresh}` : undefined} />
        <Tile icon="sparkles" tint="bg-brand-50" label="ပြန်လာဝယ်သူ" value={buyers.length ? `${Math.round((back / buyers.length) * 100)}` : "0"} unit="%" sub={`${back} / ${buyers.length} ယောက်`} />
        <Tile icon="money-bag" tint="bg-emerald-50" label="တစ်ခါဝယ် ပျမ်းမျှ" value={m.fmt(avg)} unit={m.unit} />
        <Tile icon="hourglass" tint="bg-amber-50" label="ရရန် အကြွေး" value={m.fmt(owed)} unit={m.unit} sub={owing ? `${owing} ယောက်` : undefined} />
      </div>
    </CustomersView>
  );
}

function Tile({ icon, tint, label, value, unit, sub }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; sub?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06]">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
        <Icon3D name={icon} size={32} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] leading-[1.5] text-ink-dim">{label}</p>
        <p className="num truncate text-[19px] font-bold leading-tight sm:text-[21px]">
          {value} <span className="text-[12px] font-semibold text-ink-dim">{unit}</span>
        </p>
        {sub ? <p className="num truncate text-[12px] text-ink-dim">{sub}</p> : null}
      </div>
    </div>
  );
}

function CustomersSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-12 w-44 rounded-full max-sm:w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[84px] rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="space-y-2.5 md:hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[76px] w-full rounded-2xl" />
        ))}
      </div>
      <div className="hidden space-y-px overflow-hidden rounded-3xl md:block">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[68px] w-full rounded-none" />
        ))}
      </div>
    </div>
  );
}
