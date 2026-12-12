import type { ReactNode } from "react";
import { MoneyProvider } from "@/app/_components/money";
import { requireShop } from "@/lib/session";
import { shopSettings } from "@/lib/shop-settings";

/* Print pages sit outside the (shop) frame; they still need the shop's currency for useMoney(). */
export default function PrintLayout({ children }: { children: ReactNode }) {
  const currency = requireShop({ allowPasswordChange: true })
    .then(({ shop }) => shopSettings(shop.settings).currency as string)
    .catch(() => "MMK");
  return <MoneyProvider currency={currency}>{children}</MoneyProvider>;
}
