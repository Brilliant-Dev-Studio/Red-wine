/*
 * Who can use the EasyPOS admin panel. Only "admin" is an admin to Better
 * Auth's admin plugin (lib/auth.ts); "billing" staff get no plugin powers and
 * reach only the pages that call requireAdmin({ allow: "billing" }).
 */
export const PANEL_ROLES = ["admin", "billing"] as const;
export type PanelRole = (typeof PANEL_ROLES)[number];

export const isPanelRole = (r: unknown): r is PanelRole => (PANEL_ROLES as readonly unknown[]).includes(r);

export const panelRoleLabel: Record<PanelRole, string> = {
  admin: "Admin",
  billing: "ငွေကောက်ခံ ဝန်ထမ်း",
};

export const panelRoleNote: Record<PanelRole, string> = {
  admin: "အကုန် လုပ်လို့ရ — ဆိုင်တွေ၊ data၊ admin တွေ",
  billing: "ဆိုင်အကောင့် ဖွင့်တာ၊ ငွေရတာ မှတ်တာ၊ invoice ထုတ်တာပဲ",
};
