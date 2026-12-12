import type { Metadata } from "next";
import { CatalogPage } from "../products/catalog-page";

export const metadata: Metadata = { title: "ဝန်ဆောင်မှုများ — Orange POS" };

export default function ServicesPage({ searchParams }: PageProps<"/app/services">) {
  return <CatalogPage kind="service" searchParams={searchParams} />;
}
