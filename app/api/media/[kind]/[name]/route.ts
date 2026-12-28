import { requireShop } from "@/lib/session";
import { mobileShop } from "@/lib/mobile";
import { readPhoto } from "@/lib/media";

export async function GET(request: Request, context: { params: Promise<{ kind: string; name: string }> }) {
  const { kind, name } = await context.params;
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if ((kind !== "products" && kind !== "logos" && kind !== "profiles") ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\.webp$/.test(name)) return missing();
  const ctx = request.headers.has("authorization") ? await mobileShop(request) : await requireShop();
  if (ctx instanceof Response) return ctx;
  if (kind === "profiles" && ctx.actor.kind !== "owner") return missing();
  try {
    const stream = await readPhoto(ctx.shop.ownerId, kind, name);
    if (!stream) return missing();
    return new Response(stream, { headers: {
      "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600", Vary: "Cookie, Authorization",
      "Cross-Origin-Resource-Policy": "same-origin",
    } });
  } catch (error) {
    console.error("Media read failed", error instanceof Error ? error.name : "unknown");
    return missing();
  }
}
