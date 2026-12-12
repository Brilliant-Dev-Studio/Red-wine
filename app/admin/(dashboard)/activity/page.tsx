import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { SkeletonRow } from "@/app/_components/ui/skeleton";
import { listActivity, type ActivityEntry, type ActivityWho } from "@/lib/activity-data";
import { auditTone, describeAudit } from "@/lib/audit-format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "မှတ်တမ်း — Admin" };

const WHO: [ActivityWho, string][] = [
  ["admin", "Admin တွေ"],
  ["shop", "ဆိုင်တွေ"],
  ["all", "အကုန်"],
];

/* Who did what, across every shop: Orange POS admins by default, or what shop
   owners and staff changed. Newest first, 50 at a time. */
export default function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-[clamp(1.5rem,2.6vw,2rem)]">လုပ်ဆောင်ချက် မှတ်တမ်း</h1>
      <p className="mt-1 text-[14.5px] text-ink-dim">ဘယ်သူ ဘာလုပ်ခဲ့လဲ — ဆိုင်အားလုံး</p>
      <Suspense fallback={<ListSkeleton />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/admin/activity">["searchParams"] }) {
  await requireAdmin();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const rawWho = one(sp.who);
  const who: ActivityWho = rawWho === "shop" || rawWho === "all" ? rawWho : "admin";
  const rawBefore = one(sp.before);
  const before = rawBefore && !Number.isNaN(Date.parse(rawBefore)) ? new Date(rawBefore) : null;
  const { entries, next } = await listActivity(who, before);
  const href = (w: ActivityWho, b?: string) => {
    const q = new URLSearchParams();
    if (w !== "admin") q.set("who", w);
    if (b) q.set("before", b);
    const s = q.toString();
    return s ? `/admin/activity?${s}` : "/admin/activity";
  };

  return (
    <>
      <nav aria-label="ဘယ်သူ့ လုပ်ဆောင်ချက်" className="mt-5 inline-grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07]">
        {WHO.map(([id, label]) => (
          <Link
            key={id}
            href={href(id)}
            aria-current={who === id ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold transition-colors ${who === id ? "bg-[#141012] text-white" : "text-ink-dim hover:text-pink-950"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {before ? (
        <p className="mt-4 text-[13px] text-ink-dim">
          ဟောင်းတာတွေ ကြည့်နေတယ် ·{" "}
          <Link href={href(who)} className="font-semibold text-pink-700 underline underline-offset-2">
            နောက်ဆုံးကနေ ပြန်ကြည့်မယ်
          </Link>
        </p>
      ) : null}

      {entries.length === 0 ? (
        <div className="mt-5 rounded-3xl bg-white p-10 text-center ring-1 ring-black/[.06]">
          <Icon3D name="memo" size={56} className="mx-auto" />
          <p className="mt-3 text-[15px] font-semibold">မှတ်တမ်း မရှိသေးပါ</p>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {groupByDay(entries).map(([day, items]) => (
            <section key={day} aria-label={day}>
              <h2 className="mb-2 text-[13px] font-semibold text-ink-dim">{day}</h2>
              <ol className="divide-y divide-black/[.05] rounded-3xl bg-white ring-1 ring-black/[.06]">
                {items.map((h) => (
                  <Row key={h.id} h={h} />
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      {next ? (
        <div className="mt-5 flex justify-center">
          <Link href={href(who, next)} className="inline-flex h-12 items-center rounded-full px-6 text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2]">
            ဟောင်းတာ ထပ်ကြည့်မယ်
          </Link>
        </div>
      ) : null}
    </>
  );
}

function Row({ h }: { h: ActivityEntry }) {
  const extra = describeAudit(h);
  return (
    <li className="flex gap-3 px-4 py-3.5 sm:px-5">
      <span aria-hidden className={`mt-1.5 h-[15px] w-[15px] shrink-0 rounded-full border-[3px] border-white ring-1 ${auditTone(h.action)}`} />
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] font-semibold leading-[1.6]">
          {h.label}
          {extra ? <span className="font-normal text-ink-dim"> · {extra}</span> : null}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] leading-[1.6] text-ink-dim">
          {h.shopId && h.shopName ? (
            <Link href={`/admin/shops/${h.shopId}`} className="font-semibold text-pink-700 underline-offset-2 hover:underline">
              {h.shopName}
            </Link>
          ) : null}
          <span>
            {h.actorName}
            {h.byAdmin ? <span className="ml-1.5 rounded-full bg-pink-50 px-1.5 py-px text-[11px] font-semibold text-pink-700">Admin</span> : null}
          </span>
          <span className="num">· {fmtTime(h.createdAt)}</span>
        </p>
      </div>
    </li>
  );
}

const YGN = "Asia/Yangon";
const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: YGN }).format(new Date(iso));
const fmtTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: YGN, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso));

function groupByDay(entries: ActivityEntry[]): [string, ActivityEntry[]][] {
  const today = dayKey(new Date().toISOString());
  const yesterday = dayKey(new Date(Date.now() - 86_400_000).toISOString());
  const out: [string, ActivityEntry[]][] = [];
  for (const e of entries) {
    const k = dayKey(e.createdAt);
    const label =
      k === today ? "ဒီနေ့" : k === yesterday ? "မနေ့က" : new Intl.DateTimeFormat("en-GB", { timeZone: YGN, weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date(e.createdAt));
    const last = out[out.length - 1];
    if (last && last[0] === label) last[1].push(e);
    else out.push([label, [e]]);
  }
  return out;
}

function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="မှတ်တမ်း ဖွင့်နေပါတယ်" className="mt-5">
      <div className="h-[52px] w-72 max-w-full animate-pulse rounded-2xl bg-white ring-1 ring-black/[.07] motion-reduce:animate-none" />
      <div className="mt-5 divide-y divide-black/[.05] rounded-3xl bg-white px-5 py-2 ring-1 ring-black/[.06]">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="py-2">
            <SkeletonRow />
          </div>
        ))}
      </div>
    </div>
  );
}
