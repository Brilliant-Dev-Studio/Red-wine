import { ItemDetailPage } from "../item-detail";

export default function ProductDetail({ params, searchParams }: PageProps<"/app/products/[id]">) {
  return <ItemDetailPage kind="product" params={params} searchParams={searchParams} />;
}
