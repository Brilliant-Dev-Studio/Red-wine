import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: "EasyPOS",
    short_name: "EasyPOS",
    description: "အရောင်း၊ အော်ဒါနဲ့ ကုန်လက်ကျန်တွေကို တစ်နေရာတည်းမှာ စီမံပါ။",
    lang: "my",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#faf8f6",
    theme_color: "#c2164f",
    icons: [
      { src: "/pwa/icon-192.png?v=ep", sizes: "192x192", type: "image/png" },
      { src: "/pwa/icon-512.png?v=ep", sizes: "512x512", type: "image/png" },
      { src: "/pwa/maskable-512.png?v=ep", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
