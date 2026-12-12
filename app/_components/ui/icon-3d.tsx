import Image from "next/image";

/* 3D icons from Microsoft Fluent Emoji (MIT, see public/icons3d/LICENSE.txt).
   Decorative: the text beside them always carries the meaning. */
export type Icon3DName =
  | "trophy" | "medal-1" | "medal-2" | "medal-3" | "money-bag" | "store" | "check" | "hourglass"
  | "cart" | "package" | "scissors" | "chart-up" | "bar-chart" | "sparkles" | "warning" | "alarm"
  | "locked" | "rocket" | "pie" | "people" | "key" | "memo" | "clipboard" | "credit-card" | "truck" | "receipt" | "printer" | "zzz";

export function Icon3D({ name, size = 32, className = "" }: { name: Icon3DName; size?: number; className?: string }) {
  return (
    <Image
      src={`/icons3d/${name}.png`}
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={`shrink-0 select-none drop-shadow-[0_6px_8px_rgba(28,4,16,.18)] ${className}`}
      draggable={false}
    />
  );
}
