import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./db";

/*
 * Open pending (on-hold) bills for the orders page. They are not sales yet,
 * so they stay out of revenue; totals use today's prices, like checkout.
 */

export type PendingOrder = {
  id: string;
  number: number;
  who: string | null;
  names: string;
  items: number;
  total: number;
  createdBy: string | null;
  minutesAgo: number;
  imgs: string[];
};

export async function getOpenPending(shopId: string): Promise<PendingOrder[]> {
  const res = await db.execute<{
    id: string;
    number: number;
    who: string | null;
    names: string | null;
    items: number;
    sub: number;
    discount: number;
    extras: number;
    created_by: string | null;
    minutes_ago: number;
    imgs: string[] | null;
  }>(sql`
    select pb.id, pb.number, coalesce(c.name, pb.name) as who, pb.discount, pb.created_by,
      greatest(0, floor(extract(epoch from now() - pb.updated_at) / 60))::int as minutes_ago,
      coalesce((select sum((x->>'amount')::int) from jsonb_array_elements(pb.extras) x), 0)::int as extras,
      l.names, l.items, l.sub, l.imgs
    from pending_bill pb
    left join customer c on c.id = pb.customer_id
    left join lateral (
      select
        string_agg(i.name || case when (e->>'qty')::int > 1 then ' ×' || (e->>'qty') else '' end, '၊ ') as names,
        coalesce(sum((e->>'qty')::int), 0)::int as items,
        coalesce(sum((e->>'qty')::int * coalesce(u.price, v.price, i.price)), 0)::int as sub,
        (array_agg(i.image_url) filter (where i.image_url is not null))[1:3] as imgs
      from jsonb_array_elements(pb.lines) e
      join catalog_item i on i.id = e->>'itemId'
      left join item_variant v on v.id = e->>'variantId'
      left join item_unit u on u.id = e->>'unitId'
    ) l on true
    where pb.shop_id = ${shopId} and pb.status = 'open'
    order by pb.updated_at desc
    limit 50`);
  return res.rows.map((r) => ({
    id: r.id,
    number: Number(r.number),
    who: r.who,
    names: r.names ?? "",
    items: Number(r.items ?? 0),
    total: Math.max(0, Number(r.sub ?? 0) - Number(r.discount)) + Number(r.extras),
    createdBy: r.created_by,
    minutesAgo: Number(r.minutes_ago),
    imgs: r.imgs ?? [],
  }));
}
