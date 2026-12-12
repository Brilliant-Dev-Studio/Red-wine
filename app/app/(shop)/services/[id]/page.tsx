import { ItemDetailPage } from "../../products/item-detail";

export default function ServiceDetail({ params, searchParams }: PageProps<"/app/services/[id]">) {
  return <ItemDetailPage kind="service" params={params} searchParams={searchParams} />;
}
