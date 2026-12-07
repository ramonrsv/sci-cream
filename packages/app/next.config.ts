import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { hostname: "avatars.githubusercontent.com" },
      { hostname: "lh3.googleusercontent.com" },
    ],
  },
  // Framing: 'self' everywhere except under /share/embed, designed for third-party iframes and
  // rendering no session-scoped controls. Last same-key match wins, so the embed rule stays last.
  async headers() {
    return [
      // The hosted rustdoc repeats what docs.rs publishes, so it stays out of search results.
      { source: "/rustdoc/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/rustdoc-files/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      {
        source: "/(.*)",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }],
      },
      {
        source: "/share/embed/:path*",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
    ];
  },
};

// Treemap of bundle contents via `pnpm build:analyze` (webpack-only, hence `--webpack`). Chunk
// sizes may drift from `pnpm bench:bundle` (Turbopack); use for composition, not as size of record.
export default withBundleAnalyzer({ enabled: process.env.ANALYZE === "true" })(nextConfig);
