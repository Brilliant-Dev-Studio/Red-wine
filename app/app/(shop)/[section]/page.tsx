import { Operations } from "../_operations/page-body";
import { sections, type Section } from "@/lib/operations";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { requireShop } from "@/lib/session";
import { SHOP_NAV } from "../nav";


export default function SectionPage({ params, searchParams }: PageProps<"/app/[section]">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="grid gap-5 md:grid-cols-2"><Skeleton className="h-80 w-full rounded-3xl" /><Skeleton className="h-96 w-full rounded-3xl" /></div>}>
      <Section params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Section({ params,searchParams }: PageProps<"/app/[section]">) {
  const { section } = await params;
  if (Object.hasOwn(sections,section)) return <Operations section={section as Section} query={await searchParams} />;
  const item = SHOP_NAV.find(([, href]) => href === `/app/${section}`);
  if (!item) notFound();
  const gate = item[3];
  await requireShop(gate === "cashier" || gate === "owner" ? { need: gate } : { perm: gate === "transfers" ? "inventory" : gate });
  return (
    <>
      <h1 className="text-[clamp(1.4rem,2.6vw,1.8rem)]">{item[0]}</h1>
      <section className="mt-6 grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
        <Icon3D name="rocket" size={56} />
        <h2 className="mt-3 text-[18px]">မကြာမီ ရောက်လာပါမယ်</h2>
        <p className="mt-1 max-w-md text-[14px] text-ink-dim">ဒီစာမျက်နှာကို ပြင်ဆင်နေဆဲပါ။</p>
        <Link href="/app" className="mt-5 inline-flex h-11 items-center rounded-full px-5 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2]">
          ပင်မ သို့
        </Link>
      </section>
    </>
  );
}
