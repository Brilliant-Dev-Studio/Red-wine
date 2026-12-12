"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { ANNOUNCE_DAYS } from "@/lib/announcements";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { ANNOUNCEMENT_TONES, announcement, type AnnouncementTone } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";

export type Result = { ok: true } | { ok: false; error: string };
export type PostState = { ok: true } | { ok: false; error: string; field?: "title" | "body" } | null;

const PAGE = "/admin/announcements";

/** Publish a message to every shop. */
export async function postAnnouncement(_prev: PostState, form: FormData): Promise<PostState> {
  const { user: me } = await requireAdmin();
  const title = String(form.get("title") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  const tone = String(form.get("tone") ?? "info") as AnnouncementTone;
  const audience = "all";
  const days = Number(form.get("days") ?? 7);

  if (title.length < 2) return { ok: false, error: "ခေါင်းစဉ် ထည့်ပါ။", field: "title" };
  if (title.length > 80) return { ok: false, error: "ခေါင်းစဉ်က စာလုံး ၈၀ ထက် မပိုရပါ။", field: "title" };
  if (body.length > 400) return { ok: false, error: "အသေးစိတ်က စာလုံး ၄၀၀ ထက် မပိုရပါ။", field: "body" };
  if (!ANNOUNCEMENT_TONES.includes(tone)) return { ok: false, error: "အမျိုးအစား မမှန်ပါ။" };
  if (!(ANNOUNCE_DAYS as readonly number[]).includes(days)) return { ok: false, error: "ဘယ်နှရက် ပြမလဲ ရွေးပါ။" };

  const endsAt = days ? new Date(Date.now() + days * 86_400_000) : null;
  await db.insert(announcement).values({ title, body: body || null, tone, audience, endsAt, createdBy: me.id, createdByName: me.name });
  await audit(null, me, "announcement.posted", { title, audience });
  revalidatePath(PAGE);
  return { ok: true };
}

/** Take a live announcement down now. */
export async function endAnnouncement(id: string): Promise<Result> {
  const { user: me } = await requireAdmin();
  const [row] = await db
    .update(announcement)
    .set({ endedAt: new Date() })
    .where(and(eq(announcement.id, id), isNull(announcement.endedAt)))
    .returning({ title: announcement.title });
  if (!row) return { ok: false, error: "ပိတ်ပြီးသားပါ။" };
  await audit(null, me, "announcement.ended", { title: row.title });
  revalidatePath(PAGE);
  return { ok: true };
}
