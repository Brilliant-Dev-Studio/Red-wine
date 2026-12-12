import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { listAnnouncements } from "@/lib/announcements";
import { requireAdmin } from "@/lib/session";
import { AnnouncementList, NewAnnouncementButton } from "./announcements-client";

export const metadata = { title: "ကြေညာချက် — EasyPOS Admin" };

export default function AnnouncementsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.5rem,2.6vw,2rem)]">ကြေညာချက်</h1>
          <p className="mt-1 text-[14.5px] leading-relaxed text-ink-dim">ဆိုင်တွေရဲ့ app အပေါ်ဆုံးမှာ ပြမယ့် စာ</p>
        </div>
        <NewAnnouncementButton />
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
  await requireAdmin();
  return <AnnouncementList rows={await listAnnouncements()} />;
}

function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="ကြေညာချက်တွေ ဖွင့်နေပါတယ်" className="space-y-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5">
          <Skeleton className="h-[68px] rounded-2xl" />
          <Skeleton className="mt-3 h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}
