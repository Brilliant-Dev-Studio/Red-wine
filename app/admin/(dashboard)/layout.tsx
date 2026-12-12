import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Skeleton, SkeletonCard } from "@/app/_components/ui/skeleton";
import { requireAdmin } from "@/lib/session";
import type { PanelRole } from "@/lib/admin-roles";
import { AdminShell } from "./admin-shell";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = {
  title: "Admin — EasyPOS",
  robots: { index: false, follow: false },
};

/* The frame (collapsible sidebar, phone drawer) is a client component; the
   parts that read the session stream in behind <Suspense>. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  // Which sidebar links to show; resolved inside the shell's nav Suspense.
  const role = requireAdmin({ allowPasswordChange: true, allow: "billing" })
    .then((s) => s.role)
    .catch((): PanelRole => "billing");
  return (
    <AdminShell
      role={role}
      userCard={
        <Suspense fallback={<div aria-busy="true" className="h-[60px] animate-pulse rounded-xl bg-white/5 motion-reduce:animate-none" />}>
          <UserCard />
        </Suspense>
      }
    >
      <Suspense fallback={<DashboardSkeleton />}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </AdminShell>
  );
}

/** Real check: valid session with the admin role, else redirect to login. */
async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin({ allow: "billing" });
  return <>{children}</>;
}

async function UserCard() {
  const { user } = await requireAdmin({ allow: "billing" });
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pink-500 text-[14px] font-bold text-white">
        {user.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-white">{user.name}</span>
        <span className="block truncate text-[12px]">{user.email}</span>
      </span>
      <SignOutButton compact />
    </div>
  );
}

/** Shaped like the overview page: greeting, title, two stat cards, a panel. */
function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-5xl">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-3 h-8 w-48" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <div className="mt-6 flex flex-col items-center rounded-3xl bg-white p-8 ring-1 ring-black/[.06]">
        <Skeleton className="h-14 w-14 rounded-2xl" />
        <Skeleton className="mt-4 h-5 w-48" />
        <Skeleton className="mt-2.5 h-4 w-72 max-w-full" />
        <Skeleton className="mt-6 h-12 w-44 rounded-full" />
      </div>
    </div>
  );
}
