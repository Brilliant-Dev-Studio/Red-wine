import type { Metadata } from "next";
import { Suspense } from "react";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { fmtYmd, parseRange, presetLabel } from "@/lib/date-range";
import { requireOwner } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { getStaffList } from "@/lib/staff-data";
import { StaffView } from "./staff-view";

export const metadata: Metadata = { title: "Staff များ — Orange POS" };

export default function StaffPage({ searchParams }: PageProps<"/app/staff">) {
  return (
    <Suspense fallback={<StaffSkeleton />}>
      <Staff searchParams={searchParams} />
    </Suspense>
  );
}

async function Staff({ searchParams }: { searchParams: PageProps<"/app/staff">["searchParams"] }) {
  const { shop } = await requireOwner();
  const m = shopMoney(shop);
  const sp = await searchParams;
  const range = parseRange(sp.range || sp.from ? sp : { range: "month" });
  const rows = await getStaffList(shop.id, range);
  const period = range.preset === "custom" ? `${fmtYmd(range.from)} – ${fmtYmd(range.to)}` : presetLabel[range.preset];

  const active = rows.filter((r) => r.status === "active").length;
  const sales = rows.reduce((t, r) => t + r.amount, 0);
  const commission = rows.reduce((t, r) => t + r.commission, 0);
  const tips = rows.reduce((t, r) => t + r.tips, 0);
  const top = [...rows].sort((a, b) => b.amount + b.commission * 10 - (a.amount + a.commission * 10))[0];

  return (
    <StaffView rows={rows} period={period} picker={<DateRangePicker value={range} />} service={shop.businessType === "service"}>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile icon="people" tint="bg-sky-50" label="အလုပ်လုပ်နေသူ" value={String(active)} unit="ယောက်" sub={rows.length > active ? `ပိတ်ထား ${rows.length - active}` : undefined} />
        <Tile icon="money-bag" tint="bg-emerald-50" label={`ရောင်းရငွေ (${period})`} value={m.fmt(sales)} unit={m.unit} />
        <Tile icon="credit-card" tint="bg-brand-50" label="Commission + Tip" value={m.fmt(commission + tips)} unit={m.unit} sub={tips ? `Tip ${m.fmt(tips)}` : undefined} />
        <Tile icon="trophy" tint="bg-amber-50" label="ထိပ်ဆုံး" value={top && (top.amount || top.commission) ? top.name : "—"} unit="" sub={top?.amount ? m.amt(top.amount) : undefined} text />
      </div>
    </StaffView>
  );
}

function Tile({ icon, tint, label, value, unit, sub, text }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; sub?: string; text?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06]">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
        <Icon3D name={icon} size={32} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] leading-[1.5] text-ink-dim">{label}</p>
        <p className={`truncate font-bold ${text ? "text-[16px] leading-[1.6] sm:text-[17px]" : "num text-[19px] leading-tight sm:text-[21px]"}`}>
          {value} {unit ? <span className="text-[12px] font-semibold text-ink-dim">{unit}</span> : null}
        </p>
        {sub ? <p className="num truncate text-[12px] text-ink-dim">{sub}</p> : null}
      </div>
    </div>
  );
}

function StaffSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-4 w-56" />
        </div>
        <div className="flex gap-2 max-sm:w-full">
          <Skeleton className="h-11 w-40 rounded-xl" />
          <Skeleton className="h-12 w-40 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[84px] rounded-3xl" />
        ))}
      </div>
      <div className="space-y-2.5 md:hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[132px] w-full rounded-2xl" />
        ))}
      </div>
      <div className="hidden space-y-px overflow-hidden rounded-3xl md:block">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[68px] w-full rounded-none" />
        ))}
      </div>
    </div>
  );
}
