import { desc, inArray, sql } from "drizzle-orm";
import { isPanelRole, PANEL_ROLES } from "@/lib/admin-roles";
import { Suspense } from "react";
import { SkeletonRow } from "@/app/_components/ui/skeleton";
import { db } from "@/lib/db";
import { session, user } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";
import { AddAdminButton, AdminsList, type AdminRow } from "./admins-client";

export default function AdminsPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.5rem,2.6vw,2rem)]">Admin များ</h1>
          <p className="mt-1 text-[14.5px] leading-relaxed text-ink-dim">Admin က အကုန် လုပ်လို့ရတယ်။ ငွေကောက်ခံ ဝန်ထမ်းက ဆိုင်ဖွင့်တာ၊ ငွေရတာ မှတ်တာ၊ invoice ထုတ်တာပဲ ရတယ်။</p>
        </div>
        <AddAdminButton />
      </div>
      <div className="mt-6">
        <Suspense fallback={<ListSkeleton />}>
          <List />
        </Suspense>
      </div>
    </div>
  );
}

async function List() {
  const { user: me } = await requireAdmin();
  const lastSeen = sql<Date | null>`(select max(${session.updatedAt}) from ${session} where ${session.userId} = ${user.id})`;
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, banned: user.banned, temp: user.mustChangePassword, createdAt: user.createdAt, lastSeen })
    .from(user)
    .where(inArray(user.role, [...PANEL_ROLES]))
    .orderBy(desc(user.createdAt));
  const admins: AdminRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    role: isPanelRole(r.role) ? r.role : "admin",
    blocked: !!r.banned,
    temp: r.temp,
    me: r.id === me.id,
    createdAt: r.createdAt.toISOString(),
    lastSeen: r.lastSeen ? new Date(r.lastSeen).toISOString() : null,
  }));
  return <AdminsList rows={admins} />;
}

function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Admin စာရင်း ဖွင့်နေပါတယ်" className="divide-y divide-black/[.05] rounded-3xl bg-white px-5 py-2 ring-1 ring-black/[.06]">
      {[0, 1, 2].map((i) => (
        <div key={i} className="py-2">
          <SkeletonRow />
        </div>
      ))}
    </div>
  );
}
