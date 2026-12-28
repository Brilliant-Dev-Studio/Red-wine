import { PhotoPicker } from "../photo-picker";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/app/_components/ui/card";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getOptionSets } from "@/lib/option-sets-data";
import { requireOwner } from "@/lib/session";
import { businessTypeLabel, statusLabel } from "@/lib/shop-labels";
import { PACKAGE_NAME, STAFF_LIMITS } from "@/lib/pricing";
import { shopSettings } from "@/lib/shop-settings";
import { ShopSignOut } from "../../sign-out";
import { OptionSetsView } from "../products/options/options-view";
import { CurrencySettings, PaymentsForm, ReceiptForm, ShopInfoForm } from "./settings-view";

export const metadata: Metadata = { title: "ဆက်တင် — EasyPOS" };

const TABS: [string, string, Icon3DName][] = [
  ["shop", "ဆိုင်", "store"],
  ["receipt", "ပြေစာ", "memo"],
  ["payments", "ငွေပေးချေမှု", "credit-card"],
  ["currency", "ငွေကြေး", "money-bag"],
  ["options", "Size / အရောင်", "sparkles"],
  ["account", "အကောင့်", "key"],
];
type Tab = "shop" | "receipt" | "payments" | "currency" | "options" | "account";

export default function SettingsPage({ searchParams }: PageProps<"/app/settings">) {
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">ဆက်တင်</h1>
        <p className="text-[13.5px] text-ink-dim">ဆိုင် အချက်အလက်၊ ပြေစာ၊ ငွေလက်ခံပုံ</p>
      </div>
      <Suspense fallback={<SettingsSkeleton />}>
        <Settings searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Settings({ searchParams }: { searchParams: PageProps<"/app/settings">["searchParams"] }) {
  const [{ shop, session }, sp] = await Promise.all([requireOwner(), searchParams]);
  const raw = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const tab: Tab = TABS.some(([id]) => id === raw) ? (raw as Tab) : "shop";
  const s = shopSettings(shop.settings);

  return (
    <>
      <nav aria-label="ဆက်တင် အပိုင်း" className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07] lg:inline-grid lg:grid-cols-6">
        {TABS.map(([id, label, icon]) => (
          <Link
            key={id}
            href={id === "shop" ? "/app/settings" : `/app/settings?tab=${id}`}
            aria-current={tab === id ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[13.5px] font-semibold transition-colors sm:px-4 sm:text-[14px] ${tab === id ? "bg-[#141012] text-white" : "text-ink-dim hover:text-pink-950"}`}
          >
            <Icon3D name={icon} size={22} className={`hidden sm:block ${tab === id ? "" : "opacity-60"}`} />
            {label}
          </Link>
        ))}
      </nav>

      {tab === "shop" && <PhotoPicker key={shop.id} kind="logos" initial={s.logoUrl} />}
      {tab === "account" && <PhotoPicker kind="profiles" initial={session.user.image} />}
      {tab === "shop" ? (
        <ShopInfoForm
          initial={{ name: shop.name, phone: shop.phone ?? "", address: shop.address ?? "" }}
          facts={[
            ["လုပ်ငန်း အမျိုးအစား", businessTypeLabel[shop.businessType]],
            ["Package", `${PACKAGE_NAME} · Manager ${STAFF_LIMITS.manager}၊ Cashier ${STAFF_LIMITS.cashier}`],
            ["အခြေအနေ", statusLabel[shop.status]],
            ["စတင်တဲ့ ရက်", shop.createdAt.toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "short", year: "numeric" })],
          ]}
        />
      ) : null}
      {tab === "receipt" ? <ReceiptForm initial={s.receipt} shop={{ name: shop.name, phone: shop.phone, address: shop.address }} /> : null}
      {tab === "payments" ? <PaymentsForm initial={{ methods: s.methods, accounts: s.accounts, creditDays: s.creditDays }} /> : null}
      {tab === "currency" ? <CurrencySettings key={s.currency} currency={s.currency} fx={s.fx} /> : null}
      {tab === "options" ? <Options shopId={shop.id} /> : null}
      {tab === "account" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card title="ဆိုင်ရှင် အကောင့်" icon="key">
            <dl className="divide-y divide-black/[.05] text-[14px]">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-ink-dim">နာမည်</dt>
                <dd className="min-w-0 truncate font-semibold">{session.user.name}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-ink-dim">Email</dt>
                <dd className="min-w-0 truncate font-semibold">{session.user.email}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Link href="/app/password" className="btn-primary inline-flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-semibold">
                Password ပြောင်းမယ်
              </Link>
              <ShopSignOut />
            </div>
          </Card>
          <Card title="ဝန်ထမ်း နဲ့ ခွင့်ပြုချက်" icon="people">
            <p className="text-[14px] leading-[1.6] text-ink-dim">ဝန်ထမ်း ထည့်တာ၊ PIN ပြောင်းတာ၊ ဝယ်ရင်းဈေး/အမြတ် ဖျောက်တာ စတဲ့ ခွင့်ပြုချက်တွေကို Staff စာမျက်နှာမှာ လုပ်ပါ။</p>
            <Link href="/app/staff" className="mt-4 inline-flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2]">
              Staff များ ဖွင့်မယ်
            </Link>
          </Card>
          <p className="text-[13px] leading-[1.6] text-ink-dim md:col-span-2">Email ပြောင်းချင်ရင်၊ ဆိုင်ခွဲ ထပ်ဖွင့်ချင်ရင် EasyPOS ကို ဆက်သွယ်ပါ။</p>
        </div>
      ) : null}
    </>
  );
}

/** Currency picker; locked once the shop has a sale. */

async function Options({ shopId }: { shopId: string }) {
  const { sets, categories } = await getOptionSets(shopId);
  return <OptionSetsView sets={sets} categories={categories} embedded />;
}

function SettingsSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <Skeleton className="h-[100px] w-full rounded-2xl sm:h-[52px] sm:w-[620px]" />
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-[380px] rounded-3xl" />
        <Skeleton className="h-[240px] rounded-3xl" />
      </div>
    </div>
  );
}
