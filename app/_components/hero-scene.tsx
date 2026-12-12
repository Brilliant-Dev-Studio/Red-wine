"use client";

import { useEffect, useRef, useState } from "react";

const tiles = [
  { name: "Men's cut", price: "5,000", qty: 1 },
  { name: "Beard trim", price: "2,500", qty: 1 },
  { name: "Wash & dry", price: "3,000" },
  { name: "Colour", price: "18,000" },
  { name: "Kids cut", price: "3,500" },
  { name: "Hair wax 100g", price: "8,500", low: true },
  { name: "Head massage", price: "6,000" },
  { name: "Shampoo", price: "4,200" },
];

const lines = [
  ["Men's cut", "× 1 · Myat", "5,000"],
  ["Beard trim", "× 1 · Myat", "2,500"],
  ["Hair wax 100g", "× 1", "8,500"],
];

/* The hero object: one POS, lifted off the page. Layers sit at different
   depths so the parallax reads as real volume rather than a tilted image. */
export function HeroScene() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarse = window.matchMedia("(pointer: coarse)");
    if (reduced.matches || coarse.matches) return;

    const onMove = (e: PointerEvent) => {
      if (frame.current) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        setTilt({ x: nx * 6, y: ny * -4 });
      });
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, []);

  return (
    <div
      className="relative mx-auto w-full max-w-[940px]"
      style={{ perspective: "1500px" }}
    >
      <div
        className="stage-3d relative"
        style={
          {
            "--rx": `${tilt.y}deg`,
            "--ry": `${tilt.x}deg`,
          } as React.CSSProperties
        }
      >
        {/* tablet */}
        <div
          className="rounded-[20px] bg-white p-3 ring-1 ring-black/5"
          style={{
            transform: "translateZ(0px)",
            boxShadow:
              "0 60px 90px -40px rgba(10,2,6,.65), 0 10px 24px -12px rgba(10,2,6,.4)",
          }}
        >
          <div className="grid grid-cols-[1fr_38%] gap-3">
            <div>
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[10px] text-ink-dim">
                      Today&rsquo;s goal
                    </span>
                    <span className="tnum text-[10px] font-semibold">
                      293,000 / 430,000
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-brand-100">
                    <span className="block h-full w-[68%] rounded-full bg-action" />
                  </div>
                </div>
                <span className="whitespace-nowrap rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-semibold text-brand-text">
                  12-day streak
                </span>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-2">
                {tiles.map((t) => (
                  <div
                    key={t.name}
                    className={`relative flex min-h-[64px] flex-col justify-between rounded-[9px] p-2 ${
                      t.qty
                        ? "bg-brand-50 ring-[1.5px] ring-action"
                        : "bg-[#FBFAF9] ring-1 ring-black/[.06]"
                    }`}
                  >
                    <span className="text-[9.5px] font-medium leading-tight">
                      {t.name}
                    </span>
                    <span className="tnum text-[12px] font-bold">
                      {t.price}
                      <small className="ml-0.5 text-[7px] font-medium text-ink-dim">
                        MMK
                      </small>
                    </span>
                    {t.qty ? (
                      <span className="tnum absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-action text-[9px] font-bold text-white">
                        {t.qty}
                      </span>
                    ) : null}
                    {t.low ? (
                      <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full border-[1.5px] border-brand-300" />
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[10px] bg-paper-2/60 p-2">
              <div className="h-full rounded-[6px] bg-paper/60" />
            </div>
          </div>
        </div>

        {/* receipt, lifted out of the tablet's right column */}
        <div
          className="perforate lift absolute right-[2%] top-[-7%] w-[31%] bg-paper px-4 pt-5 text-paper-ink"
          style={{
            transform: "translateZ(120px) rotateZ(-2deg)",
            boxShadow: "0 40px 60px -28px rgba(10,2,6,.6)",
          }}
        >
          <div className="flex items-start justify-between">
            <b className="display text-[12px]">Ticket #214</b>
            <span className="tnum text-[9px] text-paper-dim">14:26</span>
          </div>
          <hr className="my-2.5 border-t border-dashed border-paper-rule" />
          {lines.map(([n, m, a]) => (
            <div key={n} className="flex justify-between gap-2 py-1 text-[10px]">
              <span>
                {n}
                <em className="block text-[8.5px] not-italic text-paper-dim">
                  {m}
                </em>
              </span>
              <span className="tnum font-semibold">{a}</span>
            </div>
          ))}
          <hr className="my-2.5 border-t border-dashed border-paper-rule" />
          <div className="flex items-baseline justify-between pb-1">
            <span className="text-[9px] text-paper-dim">Due</span>
            <span className="amount text-[20px]">15,200</span>
          </div>
          <div className="mb-4 mt-2 rounded-[7px] bg-action py-2 text-center text-[10px] font-bold text-white">
            Take payment
          </div>
        </div>

        {/* phone */}
        <div
          className="lift lift-hide absolute -bottom-[14%] left-[-4%] w-[21%] rounded-[18px] bg-brand-950 p-2 ring-1 ring-white/10"
          style={{
            transform: "translateZ(190px) rotateZ(-5deg)",
            boxShadow: "0 50px 70px -30px rgba(10,2,6,.75)",
          }}
        >
          <div className="rounded-[12px] bg-action px-3 py-4 text-white">
            <span className="text-[8.5px] text-white/80">Today</span>
            <p className="amount mt-0.5 text-[17px] leading-none">482,500</p>
            <p className="mt-1 text-[8px] font-semibold">112% of goal</p>
            <div className="mt-3 flex h-7 items-end gap-1">
              {[30, 48, 38, 62, 55, 74, 100].map((h, i) => (
                <span
                  key={i}
                  style={{ height: `${h}%` }}
                  className={`flex-1 rounded-t-[2px] ${h === 100 ? "bg-white" : "bg-white/35"}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* floating chips */}
        <span
          className="lift-hide absolute right-[-3%] top-[46%] rounded-full bg-white px-3.5 py-2 text-[10px] font-bold text-brand-950 shadow-[0_24px_40px_-18px_rgba(10,2,6,.7)]"
          style={{ transform: "translateZ(240px) rotateZ(3deg)" }}
        >
          New monthly record
        </span>
        <span
          className="lift-hide absolute left-[18%] top-[-13%] rounded-full bg-brand-950 px-3.5 py-2 text-[10px] font-bold text-white shadow-[0_24px_40px_-18px_rgba(10,2,6,.7)]"
          style={{ transform: "translateZ(210px) rotateZ(-3deg)" }}
        >
          Paid · 15,200 MMK
        </span>
      </div>
    </div>
  );
}
