import "server-only";
import { db } from "./db";
import { auditLog } from "./db/schema";

export const AUDIT_ACTIONS = {
  "order.edited": "အော်ဒါ ပြင်ခဲ့တယ်",
  "shop.created": "ဆိုင် ဖွင့်ပေးခဲ့တယ်",
  "shop.branch_added": "ဆိုင်ခွဲ ဖွင့်ပေးခဲ့တယ်",
  "shop.updated": "ဆိုင်အချက်အလက် ပြင်ခဲ့တယ်",
  "shop.settings_updated": "ဆိုင်ရှင်က ဆက်တင် ပြင်ခဲ့တယ်",
  "shop.plan_changed": "Plan ပြောင်းခဲ့တယ်",
  "shop.demo_extended": "Demo ရက်တိုးခဲ့တယ်",
  "shop.suspended": "ဆိုင် ပိတ်ခဲ့တယ်",
  "shop.activated": "ဆိုင် ဖွင့်ခဲ့တယ်",
  "shop.exported": "Data export လုပ်ခဲ့တယ်",
  "shop.deleted": "ဆိုင် ဖျက်ခဲ့တယ်",
  "owner.password_reset": "ဆိုင်ရှင် password reset လုပ်ခဲ့တယ်",
  "owner.sessions_revoked": "ဆိုင်ရှင်ကို device အားလုံးကနေ logout လုပ်ခဲ့တယ်",
  "staff.added": "Staff ထည့်ခဲ့တယ်",
  "staff.disabled": "Staff ကို ပိတ်ခဲ့တယ်",
  "staff.enabled": "Staff ကို ပြန်ဖွင့်ခဲ့တယ်",
  "staff.pin_reset": "Staff PIN reset လုပ်ခဲ့တယ်",
  "staff.updated": "Staff အချက်အလက် ပြင်ခဲ့တယ်",
  "staff.removed": "Staff ဖျက်ခဲ့တယ်",
  "admin.created": "Admin အသစ် ထည့်ခဲ့တယ်",
  "admin.password_reset": "Admin password reset လုပ်ခဲ့တယ်",
  "admin.role_changed": "Admin role ပြောင်းခဲ့တယ်",
  "admin.blocked": "Admin ကို ပိတ်ခဲ့တယ်",
  "admin.unblocked": "Admin ကို ပြန်ဖွင့်ခဲ့တယ်",
  "shop.impersonated": "ဆိုင်ရှင်အဖြစ် ဝင်ကြည့်ခဲ့တယ်",
  "shop.impersonation_ended": "ဆိုင်ရှင်အဖြစ် ဝင်ကြည့်တာ ပြီးခဲ့တယ်",
  "announcement.posted": "ကြေညာချက် တင်ခဲ့တယ်",
  "announcement.ended": "ကြေညာချက် ပိတ်ခဲ့တယ်",
  "pricing.updated": "Package ဈေး ပြင်ခဲ့တယ်",
  "invoice.issued": "Invoice ထုတ်ခဲ့တယ်",
  "invoice.voided": "Invoice ပယ်ခဲ့တယ်",
  "billing.paid": "ငွေရတာ မှတ်ခဲ့တယ်",
  "billing.voided": "ငွေရတဲ့ မှတ်တမ်း ဖျက်ခဲ့တယ်",
} as const;
export type AuditAction = keyof typeof AUDIT_ACTIONS;

/** Append one entry to the shop's history. */
export async function audit(
  shopId: string | null,
  actor: { id: string; name: string },
  action: AuditAction,
  detail?: Record<string, string | number | null>,
) {
  await db.insert(auditLog).values({ shopId, actorId: actor.id, actorName: actor.name, action, detail: detail ?? null });
}
