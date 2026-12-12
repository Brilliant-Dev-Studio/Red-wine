import "server-only";
import { cookies } from "next/headers";

/** Which of an owner's shops (main or a branch) this device is working in. */
export const SHOP_COOKIE = "ep_shop";

/** Remember the shop to open. Only ever read against the owner's own shops (see loadShop). */
export async function setShopCookie(id: string) {
  (await cookies()).set(SHOP_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 365 * 86_400,
  });
}
