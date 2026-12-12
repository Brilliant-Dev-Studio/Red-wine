import { getNotices } from "@/lib/notifications-data";
import { requireShop } from "@/lib/session";

/** The header bell's list, as JSON. Asked again each time the bell opens. */
export async function GET() {
  const { shop, actor } = await requireShop();
  const body = await getNotices(shop, actor);
  return Response.json(body, { headers: { "cache-control": "private, no-store" } });
}
