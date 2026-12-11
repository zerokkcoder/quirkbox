import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the pre-commit SEO build out of `.next`, which `next dev` fills with a
  // large dev cache. Sharing the directory forces every commit to delete that
  // cache before rebuilding.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    // The pronunciation fallback loads audio straight from translate.google.com, which
    // rejects any request that carries a Referer. Keep same-origin referrers intact.
    const referrer = ["/tools/random-name", "/:locale/tools/random-name"].map((source) => ({
      source,
      headers: [{ key: "Referrer-Policy", value: "same-origin" }],
    }));

    // OCR uses a threaded WASM build and needs SharedArrayBuffer. The upscaler
    // runs a single-threaded session, so it deliberately stays non-isolated —
    // COEP would block the bundled worker chunk.
    const inference = [
      "/tools/image-to-text",
      "/:locale/tools/image-to-text",
    ].map((source) => ({
      source,
      headers: [
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
      ],
    }));

    return [...referrer, ...inference];
  },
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
