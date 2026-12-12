import { importTemplate, templateName, type TemplateKind } from "@/lib/import-templates";
import { requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";

const KINDS: TemplateKind[] = ["product", "service", "customer"];

/** Blank Excel file to fill in for an import: ?kind=product|service|customer. */
export async function GET(req: Request) {
  const asked = new URL(req.url).searchParams.get("kind") as TemplateKind;
  const kind = KINDS.includes(asked) ? asked : "product";
  const { shop } = await requireShop({ perm: kind === "customer" ? "customers" : "catalog" });
  const body = await importTemplate(kind, shopMoney(shop).unit);
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="easypos-${templateName[kind]}-template.xlsx"`,
      "cache-control": "private, no-store",
    },
  });
}
