"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { copyCatalog } from "@/lib/branch-copy";
import { db } from "@/lib/db";
import { shop } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";
import { DEMO_DAYS } from "@/lib/shop-labels";

export type CreateBranchResult =
  | { ok: true; shopId: string; shopName: string; copied: number }
  | { ok: false; error: string; field?: string; values: Record<string, string> };

/**
 * Open a branch (ဆိုင်ခွဲ) for an existing owner: a full shop of its own with
 * its own package and billing, on the same owner login. Settings (receipt,
 * payment methods, currency) come from the main shop; the catalogue too when
 * asked, with stock at zero. Billing staff may do this, like opening a shop.
 */
export async function createBranch(parentId: string, _prev: CreateBranchResult | null, form: FormData): Promise<CreateBranchResult> {
  const { user: admin } = await requireAdmin({ allow: "billing" });

  const name = String(form.get("name") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim() || null;
  const address = String(form.get("address") ?? "").trim() || null;
  const startAs = String(form.get("startAs") ?? "active");
  const copy = form.get("copy") === "on";
  const values = { name, phone: phone ?? "", address: address ?? "", startAs, copy: copy ? "on" : "" };
  const fail = (error: string, field?: string): CreateBranchResult => ({ ok: false, error, field, values });

  const [picked] = await db.select().from(shop).where(eq(shop.id, parentId));
  if (!picked) return fail("ဆိုင် မတွေ့ပါ။");
  // Always hang branches off the main shop, even when opened from a branch's page.
  const [main] = picked.parentId ? await db.select().from(shop).where(eq(shop.id, picked.parentId)) : [picked];
  if (!main) return fail("ပင်မဆိုင် မတွေ့ပါ။");

  if (name.length < 2) return fail("ဆိုင်ခွဲ နာမည် ထည့်ပါ။", "name");
  if (phone && !/^[0-9+\-\s()]{6,20}$/.test(phone)) return fail("ဖုန်းနံပါတ် မှန်မှန် ထည့်ပါ။", "phone");

  let created: { id: string; copied: number };
  try {
    created = await db.transaction(async (tx) => {
      const demo = startAs === "demo";
      const [row] = await tx
        .insert(shop)
        .values({
          name,
          businessType: main.businessType,
          phone,
          address,
          settings: main.settings,
          ownerId: main.ownerId,
          parentId: main.id,
          createdBy: admin.id,
          status: demo ? "demo" : "active",
          trialEndsAt: demo ? new Date(Date.now() + DEMO_DAYS * 86_400_000) : null,
        })
        .returning({ id: shop.id });
      const copied = copy ? await copyCatalog(tx, main.id, row.id) : 0;
      return { id: row.id, copied };
    });
  } catch {
    return fail("ဆိုင်ခွဲ ဖွင့်လို့ မရပါ။ ပြန်ကြိုးစားပါ။");
  }

  await Promise.all([
    audit(created.id, admin, "shop.created", { status: startAs === "demo" ? "demo" : "active", branchOf: main.name }),
    audit(main.id, admin, "shop.branch_added", { name, shopId: created.id, copied: created.copied }),
  ]);
  revalidatePath("/admin/shops");
  revalidatePath(`/admin/shops/${main.id}`);
  return { ok: true, shopId: created.id, shopName: name, copied: created.copied };
}
