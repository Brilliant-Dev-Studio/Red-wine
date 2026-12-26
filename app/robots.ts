import type { MetadataRoute } from "next";
import { origin } from "@/lib/public-seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/downloads/"] },
    sitemap: origin + "/sitemap.xml",
  };
}
