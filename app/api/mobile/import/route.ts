import { importItemsFile, importCustomersFile } from "@/app/app/import-actions";
import { importTemplate } from "@/lib/import-templates";
import { body, json, section } from "@/lib/mobile";
import { shopRequest } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { MAX_FILE_BYTES } from "@/lib/sheet-read";

function kindFor(req: Request) {
  const kind = new URL(req.url).searchParams.get("kind");
  return kind === "product" || kind === "customer" ? kind : null;
}

export async function GET(req: Request) {
  const kind = kindFor(req);
  if (!kind) return json({ error: "ဖိုင်အမျိုးအစား ရွေးပါ။" }, 400);
  const ctx = await section(req, kind === "product" ? "catalog" : "customers");
  if (ctx instanceof Response) return ctx;
  const file = await importTemplate(kind, shopMoney(ctx.shop).unit);
  return json({ base64: Buffer.from(file).toString("base64") });
}
export async function POST(req: Request) {
  const kind = kindFor(req);
  if (!kind) return json({ error: "ဖိုင်အမျိုးအစား ရွေးပါ။" }, 400);
  const ctx = await section(req, kind === "product" ? "catalog" : "customers");
  if (ctx instanceof Response) return ctx;
  if (Number(req.headers.get("content-length")) > (MAX_FILE_BYTES * 4) / 3 + 4096) return json({ error: "900KB အောက် ဖိုင် ရွေးပါ။" }, 413);
  const input = await body(req);
  if (
    input?.shopId !== ctx.shop.id ||
    typeof input.name !== "string" ||
    !/\.(csv|xlsx)$/i.test(input.name) ||
    typeof input.base64 !== "string" ||
    input.base64.length > (MAX_FILE_BYTES * 4) / 3 ||
    typeof input.commit !== "boolean" ||
    typeof input.update !== "boolean"
  )
    return json({ error: "ဖိုင် ပြန်စစ်ပါ။" }, 400);
  const form = new FormData();
  form.set("update", input.update ? "on" : "off");
  form.set("file", new File([new Uint8Array(Buffer.from(input.base64, "base64"))], input.name));
  const result = await shopRequest.run(ctx, () =>
    kind === "product" ? importItemsFile("product", input.commit, form) : importCustomersFile(input.commit, form)
  );
  return json(result, result.ok ? 200 : 400);
}
