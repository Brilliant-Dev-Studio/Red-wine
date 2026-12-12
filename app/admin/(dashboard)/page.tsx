import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Skeleton, SkeletonRow } from "@/app/_components/ui/skeleton";
import { fmtYmd, parseRange, presetLabel } from "@/lib/date-range";
import { fmtMMK } from "@/lib/pricing";
import { requireAdmin } from "@/lib/session";
import { businessTypeLabel } from "@/lib/shop-labels";
import { getRankings } from "@/lib/rankings-data";
import { getDashboard, type AttentionItem, type Dashboard } from "@/lib/shops-data";
import { ActivateButton } from "./attention-action";
import { Card } from "@/app/_components/ui/card";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { GrowthArea, MrrBars, NewShopsColumns, TypeDonut } from "./overview-charts";
import { PopularServices, ShopRankings } from "./rankings";

export default function AdminOverviewPage({ searchParams }: PageProps<"/admin">) {
  return (
    <div className="mx-auto max-w-7xl">
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Overview({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const { user } = await requireAdmin();
  const range = parseRange(await searchParams);
  const [d, rk] = await Promise.all([getDashboard(range), getRankings(range)]);
  const rangeText = range.preset === "custom" ? `${fmtYmd(range.from)} – ${fmtYmd(range.to, true)}` : `${presetLabel[range.preset]} · ${fmtYmd(range.from)} – ${fmtYmd(range.to, true)}`;

  return (
    <>
      {/* header + filter (filters sit in one row above the charts) */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[14px] text-ink-dim">မင်္ဂလာပါ၊ {user.name}</p>
          <h1 className="mt-0.5 text-[clamp(1.5rem,2.6vw,2rem)]">ခြုံငုံကြည့်</h1>
          <p className="num mt-0.5 text-[13px] text-ink-dim">{rangeText}</p>
        </div>
        <DateRangePicker value={range} />
      </div>

      <Kpis d={d} />

      {/* row 2: new shops + things to do */}
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card
          className="md:col-span-2"
          icon="bar-chart"
          title={`ဆိုင်အသစ် · ${d.granularity === "week" ? "အပတ်" : "ရက်"}အလိုက်`}
          hint={`ဒီကာလ ${d.newShops} ဆိုင်`}
        >
          <NewShopsColumns buckets={d.buckets} granularity={d.granularity} />
        </Card>
        <Card className="md:col-span-2 lg:col-span-1" icon="alarm"
          title="လုပ်ရန်" hint={d.attention.length ? `${d.attention.length} ခု` : undefined}>
          <Attention items={d.attention} />
        </Card>
      </div>

      {/* row 3: leaderboards */}
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card
          className="md:col-span-2"
          icon="trophy"
          title="ဆိုင် Ranking"
          hint={`ဒီကာလ order ${fmtMMK(rk.totalOrders)} · ${fmtMMK(rk.totalRevenue)} ကျပ်`}
        >
          <ShopRankings data={{ orders: rk.orders, products: rk.products, services: rk.services }} />
        </Card>
        <Card className="md:col-span-2 lg:col-span-1" icon="sparkles"
          title="လူကြိုက်အများဆုံး service" hint="ထည့်ထားတဲ့ ဆိုင်">
          <PopularServices rows={rk.popularServices} />
        </Card>
      </div>

      {/* row 4: growth, revenue mix, business mix */}
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="md:col-span-2 lg:col-span-1" icon="chart-up"
          title="ဆိုင်စုစုပေါင်း တိုးပုံ" hint={`ယခု ${d.total} ဆိုင်`}>
          <GrowthArea buckets={d.buckets} />
        </Card>
        <Card icon="money-bag"
          title="လစဉ်ဝင်ငွေ" hint="ဖွင့်ထား ဆိုင်">
          <MrrBars data={d.mrrByKind.map((p) => ({ label: p.key === "main" ? "ပင်မဆိုင်" : "ဆိုင်ခွဲ", mrr: p.mrr, shops: p.shops }))} />
        </Card>
        <Card icon="pie"
          title="လုပ်ငန်းအမျိုးအစား" hint="ဒီကာလ ဖွင့်တဲ့ ဆိုင်">
          <TypeDonut data={d.typeInRange.map((t) => ({ label: businessTypeLabel[t.key], count: t.count }))} />
        </Card>
      </div>
    </>
  );
}

/* ---------- KPI tiles ---------- */

function Delta({ now, prev }: { now: number; prev: number }) {
  if (prev === 0 && now === 0) return <span className="text-[12.5px] text-ink-dim">အရင်ကာလနဲ့ အတူတူ</span>;
  const up = now >= prev;
  const pct = prev === 0 ? null : Math.round(((now - prev) / prev) * 100);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12.5px] font-semibold ${up ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={up ? "M12 19V5M5 12l7-7 7 7" : "M12 5v14M5 12l7 7 7-7"} />
      </svg>
      <span className="num">{pct === null ? `+${now}` : `${pct > 0 ? "+" : ""}${pct}%`}</span>
      <span className="sr-only">{up ? "တက်" : "ကျ"}</span>
    </span>
  );
}

function Kpis({ d }: { d: Dashboard }) {
  const endingSoon = d.attention.filter((a) => a.kind === "ending").length;
  return (
    <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
      {/* hero: monthly revenue */}
      <div className="relative col-span-2 overflow-hidden rounded-3xl bg-[#141012] p-5 text-white sm:p-6 md:col-span-3 lg:col-span-1">
        <div aria-hidden className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-pink-600/40 blur-2xl" />
        <Icon3D name="money-bag" size={56} className="absolute right-4 top-4 rotate-[-8deg]" />
        <p className="relative text-[13.5px] text-white/70">လစဉ်ဝင်ငွေ (MRR)</p>
        <p className="relative mt-2 flex items-baseline gap-1.5">
          <span className="num text-[clamp(1.7rem,3vw,2.2rem)] font-bold leading-none">{fmtMMK(d.mrr)}</span>
          <span className="text-[13px] text-white/60">ကျပ်</span>
        </p>
        <p className="relative mt-2 text-[12.5px] text-white/60">
          ဖွင့်ထား ဆိုင် <span className="num">{d.active}</span> ဆိုင်ကနေ · ခန့်မှန်း
        </p>
      </div>

      <Kpi
        label="ဆိုင်အသစ်"
        value={d.newShops}
        icon="store"
        tone="bg-gradient-to-br from-pink-50 to-pink-100"
        foot={
          <span className="flex flex-wrap items-center gap-1.5">
            <Delta now={d.newShops} prev={d.newShopsPrev} />
            <span className="text-[12px] text-ink-dim">အရင်ကာလထက်</span>
          </span>
        }
      />
      <Kpi
        label="ဖွင့်ထား"
        value={d.active}
        icon="check"
        tone="bg-emerald-50 text-emerald-700"
        foot={
          <span className="text-[12.5px] text-ink-dim">
            ဆိုင်အားလုံးရဲ့ <span className="num font-semibold text-pink-950">{d.total ? Math.round((d.active / d.total) * 100) : 0}%</span>
          </span>
        }
      />
      <Kpi
        label="Demo"
        value={d.demo}
        className="col-span-2 md:col-span-1"
        icon="hourglass"
        tone="bg-amber-50 text-amber-700"
        foot={
          endingSoon ? (
            <span className="text-[12.5px] font-semibold text-amber-700">
              <span className="num">{endingSoon}</span> ဆိုင် ကုန်ခါနီး
            </span>
          ) : (
            <span className="text-[12.5px] text-ink-dim">ကုန်ခါနီး မရှိ</span>
          )
        }
      />
    </div>
  );
}

function Kpi({ label, value, icon, tone, foot, className = "" }: { label: string; value: number; icon: Icon3DName; tone: string; foot: ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13.5px] text-ink-dim">{label}</p>
        <span className={`grid h-12 w-12 place-items-center rounded-2xl ${tone}`}>
          <Icon3D name={icon} size={32} />
        </span>
      </div>
      <p className="num mt-1 text-[30px] font-bold leading-none">{value}</p>
      <div className="mt-2.5">{foot}</div>
    </div>
  );
}

/* ---------- things to do ---------- */

function Attention({ items }: { items: AttentionItem[] }) {
  if (items.length === 0) {
    return (
      <div className="grid place-items-center py-10 text-center">
        <Icon3D name="check" size={56} />
        <p className="mt-3 text-[14.5px] font-semibold">လုပ်စရာ မရှိပါ</p>
        <p className="text-[13px] text-ink-dim">ဆိုင်အားလုံး အဆင်ပြေနေပါတယ်။</p>
      </div>
    );
  }
  const meta: Record<AttentionItem["kind"], { tag: string; cls: string; action: string; icon: Icon3DName; bg: string }> = {
    expired: { tag: "Demo ကုန်ပြီ", cls: "bg-red-50 text-red-700", action: "ဖွင့်မယ်", icon: "warning", bg: "bg-red-50" },
    ending: { tag: "Demo ကုန်ခါနီး", cls: "bg-amber-50 text-amber-800", action: "ဖွင့်မယ်", icon: "hourglass", bg: "bg-amber-50" },
    idle: { tag: "ရောင်းတာ ရပ်နေ", cls: "bg-amber-50 text-amber-800", action: "ကြည့်မယ်", icon: "zzz", bg: "bg-amber-50" },
    suspended: { tag: "ပိတ်ထား", cls: "bg-[#f4f1f2] text-ink-dim", action: "ပြန်ဖွင့်မယ်", icon: "locked", bg: "bg-[#f4f1f2]" },
  };
  return (
    <ul className="-my-1 max-h-[340px] divide-y divide-black/[.05] overflow-y-auto pr-1">
      {items.map((a) => (
        <li key={a.id} className="flex items-center gap-3 py-3">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${meta[a.kind].bg}`}>
            <Icon3D name={meta[a.kind].icon} size={28} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14.5px] font-semibold">{a.name}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px]">
              <span className={`rounded-full px-2 py-0.5 font-semibold ${meta[a.kind].cls}`}>
                {meta[a.kind].tag}
                {a.kind === "ending" && a.daysLeft ? <span className="num"> · {a.daysLeft} ရက်</span> : null}
                {a.kind === "idle" ? <span className="num"> · {a.daysLeft === null ? "တစ်ခါမှ မရောင်းရသေး" : `${a.daysLeft} ရက်`}</span> : null}
              </span>
            </p>
          </div>
          {a.kind === "idle" ? (
            <Link
              href={`/admin/shops/${a.id}`}
              className="inline-flex h-11 shrink-0 items-center rounded-full px-4 text-[13px] font-semibold ring-1 ring-black/10 transition-colors hover:bg-[#f4f1f2]"
            >
              {meta[a.kind].action}
            </Link>
          ) : (
            <ActivateButton shopId={a.id} label={meta[a.kind].action} />
          )}
        </li>
      ))}
    </ul>
  );
}

/* ---------- shared card + skeleton ---------- */

function OverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-3.5 w-52" />
        </div>
        <Skeleton className="h-[52px] w-full rounded-2xl lg:w-[560px]" />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Skeleton className="col-span-2 h-[132px] rounded-3xl lg:col-span-1" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-3xl bg-white p-5 ring-1 ring-black/[.06]">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="mt-3 h-8 w-12" />
            <Skeleton className="mt-3 h-5 w-24 rounded-full" />
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-3xl bg-white p-6 ring-1 ring-black/[.06] md:col-span-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-6 h-56" />
        </div>
        <div className="rounded-3xl bg-white px-6 py-4 ring-1 ring-black/[.06] md:col-span-2 lg:col-span-1">
          <Skeleton className="my-2 h-4 w-16" />
          {[0, 1, 2, 3].map((i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-3xl bg-white px-6 py-4 ring-1 ring-black/[.06] md:col-span-2">
          <Skeleton className="my-2 h-11 rounded-2xl" />
          {[0, 1, 2, 3].map((i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
        <div className="rounded-3xl bg-white px-6 py-4 ring-1 ring-black/[.06] md:col-span-2 lg:col-span-1">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`rounded-3xl bg-white p-6 ring-1 ring-black/[.06] ${i === 0 ? "md:col-span-2 lg:col-span-1" : ""}`}>
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-6 h-44" />
          </div>
        ))}
      </div>
    </div>
  );
}
