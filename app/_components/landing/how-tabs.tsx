"use client";

import { useEffect, useState, type ReactNode } from "react";

export type HowStep = {
  title: string;
  body: string;
  points: string[];
  tint: string; // gradient classes behind the preview card
  card: ReactNode;
};

const STEP_MS = 6000;

/* How-it-works as tabs: steps on the left, the chosen step's screen on the
   right. Advances on its own every 6s with a progress bar; pauses while the
   pointer is over it, and never auto-advances under reduced motion. */
export function HowTabs({ steps }: { steps: HowStep[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (paused || reduced) return;
    const id = window.setTimeout(() => setActive((i) => (i + 1) % steps.length), STEP_MS);
    return () => window.clearTimeout(id);
  }, [active, paused, reduced, steps.length]);

  const step = steps[active];

  return (
    <div
      className="grid items-center gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-14"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div role="tablist" aria-label="ဘယ်လို အလုပ်လုပ်လဲ" className="space-y-2.5">
        {steps.map((s, i) => {
          const on = i === active;
          return (
            <button
              key={s.title}
              role="tab"
              type="button"
              aria-selected={on}
              aria-controls="how-panel"
              onClick={() => setActive(i)}
              className={`relative block w-full overflow-hidden rounded-2xl px-5 py-4 text-left transition-[background-color,box-shadow] duration-200 ${
                on
                  ? "bg-white shadow-[0_18px_40px_-26px_rgba(28,4,16,.45)] ring-1 ring-black/5"
                  : "hover:bg-white/60"
              }`}
            >
              <span className="flex items-center gap-3.5">
                <span
                  className={`num grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[13px] font-bold transition-colors ${
                    on ? "bg-pink-500 text-white" : "bg-white text-pink-600 ring-1 ring-pink-100"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className={`text-[16.5px] font-semibold leading-[1.6] ${on ? "text-pink-950" : "text-[#4a3d43]"}`}>
                  {s.title}
                </span>
              </span>

              {on ? (
                <span className="block pl-[50px]">
                  <span className="mt-1.5 block text-[14.5px] text-ink-dim">{s.body}</span>
                  <span className="mt-3 flex flex-wrap gap-1.5">
                    {s.points.map((p) => (
                      <span key={p} className="rounded-full bg-pink-50 px-3 py-1 text-[12.5px] font-medium text-pink-700">
                        {p}
                      </span>
                    ))}
                  </span>
                </span>
              ) : null}

              {on && !reduced ? (
                <span className="absolute inset-x-0 bottom-0 h-[3px] bg-pink-100">
                  <span
                    key={`${active}-${paused}`}
                    className="block h-full origin-left bg-pink-500"
                    style={{
                      animation: `how-progress ${STEP_MS}ms linear forwards`,
                      animationPlayState: paused ? "paused" : "running",
                    }}
                  />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        id="how-panel"
        role="tabpanel"
        className={`relative flex min-h-[420px] items-center justify-center overflow-hidden rounded-[32px] bg-gradient-to-br p-6 sm:p-10 ${step.tint}`}
      >
        <div aria-hidden className="dots absolute inset-0 opacity-40" />
        <div key={active} className="how-swap relative w-full max-w-[440px]">
          {step.card}
        </div>
      </div>
    </div>
  );
}
