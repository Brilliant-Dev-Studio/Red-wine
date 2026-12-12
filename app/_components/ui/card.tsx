import type { ReactNode } from "react";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";

/** White dashboard card with a titled header (optional 3D icon and hint or action on the right). */
export function Card({
  title,
  hint,
  icon,
  action,
  children,
  className = "",
  id,
}: {
  title: string;
  hint?: ReactNode;
  icon?: Icon3DName;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`rounded-3xl bg-white p-5 ring-1 ring-black/[.06] sm:p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2.5 whitespace-nowrap text-[16px]">
          {icon ? <Icon3D name={icon} size={30} /> : null}
          {title}
        </h2>
        {hint ? <span className="num text-[12.5px] text-ink-dim">{hint}</span> : null}
        {action}
      </div>
      {children}
    </section>
  );
}
