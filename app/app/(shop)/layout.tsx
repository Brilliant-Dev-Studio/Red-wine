import { Suspense, type ReactNode } from "react";
import { MoneyProvider } from "@/app/_components/money";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { shopSettings } from "@/lib/shop-settings";
import { PERMS } from "@/lib/permissions";
import { accessOf, requireShop } from "@/lib/session";
import type { NavGate } from "./nav";
import { familyOf } from "@/lib/transfers-data";
import { ShopSignOut } from "../sign-out";
import { BrandSwitcher, HeaderShopSwitch, ProfileMenu } from "./header-widgets";
import Image from "next/image";
import { ShopShell, LogoMark } from "./shop-shell";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { ViewAsBar } from "../view-as-bar";
import { cookies } from "next/headers";
import { announcementsFor, DISMISS_COOKIE } from "@/lib/announcements";
import { AnnouncementsBar } from "../announcements-bar";

/* Session-dependent bits of the frame are streamed into the client shell as
   Suspense slots; requireShop() is cached per request. */
export default function ShopLayout({ children }: { children: ReactNode }) {
  // Resolved inside the shell's nav Suspense; a failed lookup (redirect) shows the least.
  const access = requireShop()
    .then(async ({ actor, shop }): Promise<NavGate[]> => [
      "cashier",
      ...PERMS.filter((p) => actor.perms[p]),
      ...(actor.kind === "owner" ? (["owner"] as const) : []),
      ...(actor.perms.inventory && (await familyOf(shop)).length > 1 ? (["transfers"] as const) : []),
    ])
    .catch((): NavGate[] => ["cashier"]);
  // The shop's currency, read by useMoney() in client components without holding up the page.
  const currency = requireShop({ allowPasswordChange: true })
    .then(({ shop }) => shopSettings(shop.settings).currency as string)
    .catch(() => "MMK");
  return (
    <ShopShell
      access={access}
      logo={<Suspense fallback={<LogoMark />}><ShopLogo /></Suspense>}
      brand={
        <Suspense fallback={<BrandSkeleton />}>
          <Brand />
        </Suspense>
      }
      userCard={
        <Suspense fallback={<Skeleton className="h-[60px] w-full rounded-2xl" />}>
          <UserCard />
        </Suspense>
      }
      profile={
        <Suspense fallback={<Skeleton className="h-11 w-11 rounded-xl" />}>
          <Profile />
        </Suspense>
      }
      shopSwitch={
        <Suspense fallback={null}>
          <ShopSwitch variant="pill" />
        </Suspense>
      }
      shopStrip={
        <Suspense fallback={null}>
          <ShopSwitch variant="strip" />
        </Suspense>
      }
    >
      <Suspense fallback={null}>
        <ViewingAs />
      </Suspense>
      <Suspense fallback={null}>
        <Announcements />
      </Suspense>
      <MoneyProvider currency={currency}>{children}</MoneyProvider>
    </ShopShell>
  );
}

/** The "admin is viewing as owner" bar; nothing for everyone else. */
async function ViewingAs() {
  const ctx = await requireShop({ allowPasswordChange: true }).catch(() => null);
  const by = ctx?.session?.session.impersonatedBy;
  if (!ctx || !by) return null;
  const [admin] = await db.select({ name: user.name }).from(user).where(eq(user.id, by)).limit(1);
  const until = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", hour: "numeric", minute: "2-digit", hour12: true }).format(ctx.session!.session.expiresAt);
  return <ViewAsBar admin={admin?.name ?? "Admin"} shop={ctx.shop.name} until={until} />;
}

/** Live Orange POS announcements, minus ones hidden on this device. */
async function Announcements() {
  const ctx = await requireShop({ allowPasswordChange: true }).catch(() => null);
  if (!ctx) return null;
  const hidden = decodeURIComponent((await cookies()).get(DISMISS_COOKIE)?.value ?? "").split(",").filter(Boolean);
  const items = await announcementsFor(hidden);
  return items.length ? <AnnouncementsBar items={items} /> : null;
}

/** Owners only: which shop (main or branch) this device is in, and a way to switch. */
async function ShopSwitch({ variant }: { variant: "pill" | "strip" }) {
  const ctx = await requireShop().catch(() => null);
  if (!ctx || ctx.actor.kind !== "owner") return null;
  return <HeaderShopSwitch name={ctx.shop.name} branch={!!ctx.shop.parentId} shops={ctx.shops} current={ctx.shop.id} variant={variant} />;
}

async function ShopLogo() {
  const { shop } = await requireShop();
  const src = shop.settings.logoUrl;
  return src ? <Image unoptimized src={src} width={40} height={40} alt="" className="size-10 rounded-xl bg-white object-contain" /> : <LogoMark />;
}

async function Brand() {
  const { shop, shops, actor } = await requireShop();
  const sub = shop.parentId ? "ဆိုင်ခွဲ" : "Store";
  // Owners always get the switcher (with a "how to add a branch" note while there is one shop).
  if (actor.kind === "owner") return <BrandSwitcher name={shop.name} sub={sub} shops={shops} current={shop.id} />;
  return (
    <>
      <p className="truncate text-[15px] font-bold leading-snug">{shop.name}</p>
      <p className="whitespace-nowrap text-[11.5px] font-semibold uppercase tracking-[.12em] opacity-70">
        {sub}
      </p>
    </>
  );
}

function BrandSkeleton() {
  return (
    <div className="space-y-1.5" aria-busy="true">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-3 w-16" />
    </div>
  );
}

const ROLE_LABEL = { owner: "ဆိုင်ပိုင်ရှင်", manager: "မန်နေဂျာ", cashier: "ငွေကိုင်" } as const;

async function UserCard() {
  const { actor, session } = await requireShop();
  return (
    <div className="flex items-center gap-3 pl-1">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-[14px] font-bold text-white ring-1 ring-white/20">
        {session?.user.image ? <Image unoptimized src={session.user.image} width={36} height={36} alt="" className="size-9 rounded-full object-cover" /> : Array.from(actor.name)[0]?.toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold leading-normal">{actor.name}</span>
        <span className="block text-[12px] leading-normal opacity-60">{ROLE_LABEL[accessOf(actor)]}</span>
      </span>
      <ShopSignOut compact staff={actor.kind === "staff"} />
    </div>
  );
}

async function Profile() {
  const { actor, shop, shops, session } = await requireShop();
  return (
    <ProfileMenu
      image={session?.user.image}
      name={actor.name}
      email={actor.kind === "owner" ? actor.email : shop.name}
      role={ROLE_LABEL[accessOf(actor)]}
      staff={actor.kind === "staff"}
      shops={shops}
      current={shop.id}
    />
  );
}
