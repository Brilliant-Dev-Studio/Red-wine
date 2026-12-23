/*
 * What a staff member may see and do. Each role starts from a preset; the
 * owner can then switch single permissions on or off per person. The owner
 * always has everything. Plain data so the client can show the same labels.
 */

export const ORDER_PERMS = ["editItems", "editQty", "editPrice", "editDiscount", "editPayment", "editCustomer", "editNote"] as const;
export const canEditOrder = (perms: Perms) => ORDER_PERMS.some(key => perms[key]);
export const PERMS = [...ORDER_PERMS, "viewCost", "discount", "sellOnCredit", "reports", "catalog", "inventory", "customers", "credit", "refund"] as const;
export type Perm = (typeof PERMS)[number];
export type Perms = Record<Perm, boolean>;
/** Per-person changes on top of the role preset (only the keys that differ are stored). */
export type PermOverrides = Partial<Perms>;

export const PERM_INFO: Record<Perm, { label: string; hint: string; group: "money" | "sell" | "pages" | "orders" }> = {
  editItems: { label: "ပစ္စည်း ထည့် / ဖယ်", hint: "ပစ္စည်းပြောင်းပြီး ကုန်လက်ကျန် ညှိခွင့်", group: "orders" },
  editQty: { label: "အရေအတွက်", hint: "အရေအတွက်နဲ့ ကုန်လက်ကျန် ညှိခွင့်", group: "orders" },
  editPrice: { label: "ရောင်းဈေး", hint: "ဘေလ်ထဲက တစ်ခုချင်းဈေး ပြင်ခွင့်", group: "orders" },
  editDiscount: { label: "လျှော့ဈေး", hint: "ငွေရှင်းပြီး ဘေလ်ရဲ့ လျှော့ဈေး ပြင်ခွင့်", group: "orders" },
  editPayment: { label: "ငွေပေးနည်း", hint: "ငွေသား၊ KBZPay စတဲ့ ပေးချေနည်း ပြောင်းခွင့်", group: "orders" },
  editCustomer: { label: "ဖောက်သည်", hint: "ဘေလ်ရဲ့ ဖောက်သည် ပြောင်းခွင့်", group: "orders" },
  editNote: { label: "မှတ်ချက်", hint: "ဘေလ်ပေါ်က မှတ်ချက် ပြင်ခွင့်", group: "orders" },
  refund: { label: "ပြန်အပ် / လဲလှယ်", hint: "ဘောင်ချာအရ ပစ္စည်းပြန်လက်ခံ၊ ငွေပြန်အမ်းခွင့်", group: "sell" },
  viewCost: { label: "ဝယ်ရင်းဈေး နဲ့ အမြတ် မြင်ရမယ်", hint: "ပိတ်ထားရင် ဝယ်ရင်းဈေး၊ အမြတ်၊ အမြတ်ရာခိုင်နှုန်း အကုန် ဖျောက်ထားမယ်", group: "money" },
  discount: { label: "လျှော့ဈေး ပေးလို့ ရမယ်", hint: "ငွေရှင်းတဲ့အခါ လျှော့ဈေး ထည့်ခွင့်", group: "sell" },
  sellOnCredit: { label: "အကြွေး ရောင်းလို့ ရမယ်", hint: "ငွေ မပြည့်ဘဲ အကြွေးနဲ့ ရောင်းခွင့်", group: "sell" },
  reports: { label: "ပင်မ နဲ့ အစီရင်ခံစာ", hint: "ရောင်းရငွေ စုစုပေါင်း၊ ဇယားတွေ ကြည့်ခွင့်", group: "pages" },
  catalog: { label: "ပစ္စည်း / ဝန်ဆောင်မှု ထည့် ပြင်", hint: "ဈေးနှုန်း ပြောင်းတာ ပါတယ်", group: "pages" },
  inventory: { label: "ကုန်လက်ကျန်", hint: "Stock ထည့် နှုတ် ပြင်ခွင့်", group: "pages" },
  customers: { label: "ဖောက်သည်များ", hint: "ဖောက်သည် စာရင်း ကြည့် ပြင်ခွင့်", group: "pages" },
  credit: { label: "အကြွေးစာရင်း နဲ့ ငွေဆပ် မှတ်", hint: "ဘယ်သူ ဘယ်လောက် ကျန်လဲ ကြည့်ခွင့်", group: "pages" },
};

export const PERM_GROUPS: { id: "money" | "sell" | "pages" | "orders"; label: string }[] = [
  { id: "money", label: "ငွေ" },
  { id: "sell", label: "ရောင်းတဲ့အခါ" },
  { id: "orders", label: "အော်ဒါ ပြင်ခွင့်" },
  { id: "pages", label: "ဝင်ကြည့်ခွင့်ရှိတဲ့ စာမျက်နှာ" },
];

const all = (v: boolean) => Object.fromEntries(PERMS.map((p) => [p, v])) as Perms;

export const ROLE_PERMS: Record<"cashier" | "manager", Perms> = {
  cashier: { ...all(false), discount: true, sellOnCredit: true },
  manager: { ...all(true), ...Object.fromEntries(ORDER_PERMS.map(p => [p, false])) },
};
export const OWNER_PERMS: Perms = all(true);

/** The role preset with this person's changes applied. Unknown keys are dropped. */
export function effectivePerms(role: "cashier" | "manager", overrides: PermOverrides | null | undefined): Perms {
  const out = { ...ROLE_PERMS[role] };
  for (const p of PERMS) if (typeof overrides?.[p] === "boolean") out[p] = overrides[p]!;
  return out;
}

/** Only what differs from the role preset, so a later change to a preset still reaches everyone else. */
export function diffPerms(role: "cashier" | "manager", perms: Partial<Perms>): PermOverrides {
  const out: PermOverrides = {};
  for (const p of PERMS) if (typeof perms[p] === "boolean" && perms[p] !== ROLE_PERMS[role][p]) out[p] = perms[p];
  return out;
}
