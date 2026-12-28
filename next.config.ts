import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep previously shared links from installing the broken launcher.
  async redirects() {
    return ["1.0.0", "1.1.0", "1.1.1", "1.1.2", "1.2.0", "1.2.1", "1.2.2"].map((version) => ({
      source: `/downloads/EasyPOS-${version}.apk`,
      destination: "/downloads/EasyPOS-1.2.3.apk",
      permanent: false,
    }));
  },
  async headers() {
    return [
      {
        source: "/downloads/EasyPOS-1.2.3.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="EasyPOS-1.2.3.apk"' },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
