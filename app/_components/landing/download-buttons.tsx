export function DownloadButtons({ light = false }: { light?: boolean }) {
  return (
    <a
      href="/download"
      className={`inline-flex min-h-12 max-w-full items-center gap-3 rounded-2xl px-5 py-2.5 text-left shadow-sm transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-500 ${light ? "bg-white text-pink-950" : "bg-[#141012] text-white"}`}
    >
      <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
      </svg>
      <span>
        <span className="block text-sm font-semibold">Download EasyPOS</span>
        <span className="block text-xs font-medium opacity-75">Android · iPhone · iPad</span>
      </span>
    </a>
  );
}
