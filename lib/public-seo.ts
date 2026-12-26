import type { Metadata } from "next";

export const origin = "https://www.easy-pos-system.com";
export const publicPaths = ["/", "/download", "/privacy"] as const;
export const logo = origin + "/pwa/icon-512.png";

export function publicMetadata(
  path: (typeof publicPaths)[number],
  title: string,
  description: string,
): Metadata {
  const url = origin + path;
  const images = [{ url: logo, width: 512, height: 512, alt: "EasyPOS" }];
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { type: "website", url, siteName: "EasyPOS", locale: "my_MM", title, description, images },
    twitter: { card: "summary", title, description, images },
  };
}
