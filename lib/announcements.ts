import "server-only";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "./db";
import { announcement, type AnnouncementTone } from "./db/schema";

export const DISMISS_COOKIE = "ep_ann_hidden";
/** "0" = until an admin takes it down. */
export const ANNOUNCE_DAYS = [1, 3, 7, 30, 0] as const;

export type ShopAnnouncement = { id: string; title: string; body: string | null; tone: AnnouncementTone };

const live = () => and(isNull(announcement.endedAt), or(isNull(announcement.endsAt), gt(announcement.endsAt, new Date())));

/** Live announcements for every shop, newest first, minus ones this device hid. */
export async function announcementsFor(hidden: string[]): Promise<ShopAnnouncement[]> {
  const rows = await db
    .select({ id: announcement.id, title: announcement.title, body: announcement.body, tone: announcement.tone })
    .from(announcement)
    .where(and(live(), eq(announcement.audience, "all")))
    .orderBy(desc(announcement.createdAt))
    .limit(5);
  return rows.filter((r) => !hidden.includes(r.id));
}

export type AnnouncementRow = {
  id: string;
  title: string;
  body: string | null;
  tone: AnnouncementTone;
  audience: string;
  endsAt: string | null;
  endedAt: string | null;
  live: boolean;
  createdByName: string;
  createdAt: string;
};

/** The admin list: everything, newest first (live ones first). */
export async function listAnnouncements(): Promise<AnnouncementRow[]> {
  const rows = await db.select().from(announcement).orderBy(desc(announcement.createdAt)).limit(100);
  const now = Date.now();
  return rows
    .map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      tone: r.tone,
      audience: r.audience,
      endsAt: r.endsAt?.toISOString() ?? null,
      endedAt: r.endedAt?.toISOString() ?? null,
      live: !r.endedAt && (!r.endsAt || r.endsAt.getTime() > now),
      createdByName: r.createdByName,
      createdAt: r.createdAt.toISOString(),
    }))
    .sort((a, b) => Number(b.live) - Number(a.live));
}
