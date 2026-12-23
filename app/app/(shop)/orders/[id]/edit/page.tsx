import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { db } from "@/lib/db";
import { customer } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { requireShop } from "@/lib/session";
import { shopSettings } from "@/lib/shop-settings";
import { readOrder } from "@/lib/order-edit";
import { canEditOrder } from "@/lib/permissions";
import { products } from "../../../_operations/page-body";
import { Editor } from "./editor";

type Props = { params: Promise<{ id: string }> };
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <FormData params={params} />
    </Suspense>
  );
}

async function FormData({ params }: Props) {
  const {
    shop,
    actor: { perms },
  } = await requireShop();
  const { id } = await params;
  if (!canEditOrder(perms) || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const order = await readOrder(db, shop.id, id);
  if (!order) notFound();
  const { bill, pay, lines, reason, extras, version } = order;
  const [customers, choices] = await Promise.all([
    !reason && perms.editCustomer
      ? db
          .select({ id: customer.id, name: customer.name, phone: customer.phone })
          .from(customer)
          .where(eq(customer.shopId, shop.id))
          .orderBy(customer.name)
      : [],
    !reason && perms.editItems ? products(shop.id) : [],
  ]);
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link className="inline-flex min-h-11 items-center font-semibold text-pink-700" href={`/app/orders/${id}`}>
        ← ပြေစာသို့ ပြန်သွားမယ်
      </Link>
      <h1 className="text-xl font-bold leading-loose">
        အော်ဒါ ပြင်မယ် {bill.receiptNo && "#" + String(bill.receiptNo).padStart(5, "0")}
      </h1>
      {reason && (
        <p className="rounded-2xl bg-amber-50 p-4 leading-loose text-amber-950">
          {reason} {perms.editNote ? "မှတ်ချက်ပဲ ပြင်နိုင်ပါတယ်။" : "ဒီဘေလ်ကို ပြင်လို့မရပါ။"}
        </p>
      )}
      {(!reason || perms.editNote) && (
        <Editor
          key={version}
          id={id}
          version={version}
          locked={!!reason}
          perms={perms}
          initial={lines.map(({ id, itemId, variantId, name, unitName, qty, price }) => ({
            id,
            itemId: itemId!,
            variantId,
            name,
            unit: unitName ?? "",
            qty,
            price,
          }))}
          total={bill.total}
          extras={extras}
          discount={bill.discount}
          method={pay?.method ?? "cash"}
          customerId={bill.customerId}
          note={bill.note ?? ""}
          methods={shopSettings(shop.settings).methods}
          customers={customers}
          choices={choices}
        />
      )}
    </div>
  );
}
