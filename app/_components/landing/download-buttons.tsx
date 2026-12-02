import Image from "next/image";
import type { ReactNode } from "react";

/* Official store badges (public/badges): Apple's "Download on the App
   Store" SVG from developer.apple.com and Google's "Get it on Google Play"
   PNG from play.google.com. Do not recolour, redraw or crop them.

   The apps are not out yet. With no URL a badge renders as a plain image
   (not a link) under a "မကြာမီ" (coming soon) label. Put the store URLs
   below once the listings are live — both stores' badge guidelines expect
   the badge to link to an app that is actually available. */

const APP_STORE_URL: string | null = null; // TODO: iOS App Store listing URL
const PLAY_STORE_URL: string | null = null; // TODO: Google Play listing URL

export function DownloadButtons({ showSoon = true }: { showSoon?: boolean }) {
  const comingSoon = !APP_STORE_URL || !PLAY_STORE_URL;

  const apple = (
    <Image
      src="/badges/app-store.svg"
      alt="Download on the App Store"
      width={150}
      height={50}
      className="h-[46px] w-auto"
    />
  );
  // The Google PNG carries its own clear space; scale it up and pull the
  // margins in so the black badge matches the Apple badge's height.
  const google = (
    <Image
      src="/badges/google-play.png"
      alt="Get it on Google Play"
      width={646}
      height={250}
      className="-mx-[12px] -my-[12px] h-[70px] w-auto"
    />
  );

  const wrap = (href: string | null, el: ReactNode) =>
    href ? (
      <a href={href} className="inline-block transition-transform duration-150 hover:-translate-y-0.5">
        {el}
      </a>
    ) : (
      <span className="inline-block">{el}</span>
    );

  return (
    <div className="flex flex-wrap items-center gap-3">
      {wrap(APP_STORE_URL, apple)}
      {wrap(PLAY_STORE_URL, google)}
      {showSoon && comingSoon ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-50 px-2.5 py-0.5 text-[12px] font-semibold text-pink-600">
          <span className="h-1.5 w-1.5 rounded-full bg-pink-500" />
          မကြာမီ
        </span>
      ) : null}
    </div>
  );
}
