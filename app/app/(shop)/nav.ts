import type { Perm } from "@/lib/permissions";

/* Shop app sections: [label, href, line-icon path, who may open it, group].
   "cashier" = everyone, "owner" = owner only, "transfers" = stock permission
   and more than one shop on the owner login, otherwise the permission needed.
   Pages not built yet render a "coming soon" state from [section]/page.tsx.
   Each page still checks access itself (requireShop({ need / perm })). */
export type NavGate = "cashier" | "owner" | Perm | "transfers";
/* Grouped by how often a shop uses them: selling first, then people,
   stock, and back-office last. A heading shows where a group starts. */
export type NavGroup = "sell" | "people" | "stock" | "manage";
export const NAV_GROUPS: Record<NavGroup, string> = {
  sell: "အရောင်း",
  people: "ဖောက်သည်",
  stock: "ကုန်ပစ္စည်း",
  manage: "စီမံခန့်ခွဲ",
};
export const SHOP_NAV: [string, string, string, NavGate, NavGroup][] = [
  ["ပင်မ", "/app", "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z", "reports", "sell"],
  ["အရောင်း (POS)", "/app/pos", "M3 4h2l2.2 10.5a1.5 1.5 0 001.5 1.2h8.6a1.5 1.5 0 001.5-1.1L21 8H6.2M9 20h.01M17 20h.01", "cashier", "sell"],
  ["အော်ဒါများ", "/app/orders", "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3", "cashier", "sell"],
  ["ပြန်အပ် / လဲလှယ်", "/app/returns", "M9 5L3 11l6 6M4 11h11a6 6 0 010 12", "refund", "sell"],
  ["အဖွင့်အပိတ်", "/app/shifts", "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0", "cashier", "sell"],
  ["ပို့ဆောင်မှု", "/app/deliveries", "M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z", "cashier", "sell"],
  ["ဖောက်သည်များ", "/app/customers", "M9 11a4 4 0 100-8 4 4 0 000 8zM3 21a6 6 0 0112 0M17 11a3 3 0 100-6M21 21a5 5 0 00-4-4.9", "customers", "people"],
  ["ကုန်ပေးသွင်းသူများ", "/app/suppliers", "M3 20h18M5 20V9l7-5 7 5v11M9 20v-7h6v7", "owner", "people"],
  ["အကြွေးစာရင်း", "/app/credit", "M4 6h16v12H4zM4 10h16M8 15h3", "credit", "people"],
  ["ကုန်ပစ္စည်းများ", "/app/products", "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8", "catalog", "stock"],
  ["အဝယ်စာရင်း", "/app/purchases", "M4 5h16v16H4zM8 3v5M16 3v5M8 12h8M8 16h5", "owner", "stock"],
  ["ကုန်လက်ကျန်", "/app/inventory", "M4 7h16M4 12h16M4 17h10M18 15v6M15 18h6", "inventory", "stock"],
  ["အုပ်စုများ", "/app/categories", "M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z", "catalog", "stock"],
  ["ပစ္စည်း လွှဲပြောင်း", "/app/transfers", "M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4", "transfers", "stock"],
  ["Error ပစ္စည်း", "/app/products/errors", "M12 3l9 16H3zM12 10v4M12 17h.01", "inventory", "stock"],
  ["အစီရင်ခံစာ", "/app/reports", "M4 20V10M10 20V4M16 20v-7M22 20H2", "reports", "manage"],
  ["ဆိုင်အသုံးစရိတ်", "/app/expenses", "M3 6h18v13H3zM3 10h18M7 15h4", "owner", "manage"],
  ["အပိုကုန်ကျစရိတ်", "/app/extras", "M6 3h12v18l-3-2-3 2-3-2-3 2zM12 8v6M9 11h6", "reports", "manage"],
  ["Staff များ", "/app/staff", "M16 11a3 3 0 100-6 3 3 0 000 6zM8 11a3 3 0 100-6 3 3 0 000 6zM2 20a6 6 0 0112 0M14 20a6 6 0 018-5.6", "owner", "manage"],
  ["Printer", "/app/printer", "M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z", "cashier", "manage"],
  ["ဆက်တင်", "/app/settings", "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z", "owner", "manage"],
];
