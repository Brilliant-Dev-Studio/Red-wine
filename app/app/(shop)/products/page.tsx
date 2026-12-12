import type { Metadata } from "next";
import { CatalogPage } from "./catalog-page";

export const metadata: Metadata = { title: "ကုန်ပစ္စည်းများ — Orange POS" };

export default function ProductsPage({ searchParams }: PageProps<"/app/products">) {
  return <CatalogPage kind="product" searchParams={searchParams} />;
}
