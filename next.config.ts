import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Minimal self-contained server bundle for the Raspberry Pi (small footprint, low RAM).
  output: "standalone",
  // React <ViewTransition> integration: release covers morph between pages (see CoverMorph).
  experimental: { viewTransition: true },
  images: {
    // Uploaded media lives under storage/uploads, served at /uploads by a route handler.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  // Crawlers and old browsers ask for /favicon.ico; serve the square PNG icon.
  async redirects() {
    return [{ source: "/favicon.ico", destination: "/icon-48.png", permanent: true }];
  },
  // German is the default locale and lives at unprefixed URLs: serve them from
  // the internal /de tree. Done here rather than in proxy.ts, because a proxy
  // rewrite behind the Cloudflare Tunnel is treated as an external https fetch.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/de" },
        {
          source: "/:path((?!(?:en|de|api|admin|_next|uploads)(?:/|$))(?!.*\\.[^/]+$).+)",
          destination: "/de/:path",
        },
      ],
    };
  },
};

export default nextConfig;
