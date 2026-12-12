/* Skeleton placeholders for fetching states. Shape them like the content
   that is coming so nothing jumps when it arrives. The pulse stops under
   prefers-reduced-motion. */

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-xl bg-black/[.06] motion-reduce:animate-none ${className}`} />;
}

/** A card-shaped placeholder: icon, two lines of text. */
export function SkeletonCard({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`rounded-3xl bg-white p-6 ring-1 ring-black/[.06] ${className}`}>
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-12 rounded-2xl" />
        <div className="flex-1 space-y-2.5">
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-3 w-3/5" />
        </div>
      </div>
    </div>
  );
}

/** A list/table row placeholder. */
export function SkeletonRow() {
  return (
    <div aria-hidden className="flex items-center gap-3 py-3">
      <Skeleton className="h-9 w-9 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3.5 w-1/3" />
        <Skeleton className="h-3 w-1/5" />
      </div>
      <Skeleton className="h-6 w-16 rounded-full" />
    </div>
  );
}
