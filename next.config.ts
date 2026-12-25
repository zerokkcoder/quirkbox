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

    // Legacy links can contain private text or costs before hydration cleans the URL.
    const privateTools = ["qr-code-generator", "ascii-art-generator", "ai-roi-calculator"]
      .flatMap((tool) => ["/tools/" + tool, "/zh/tools/" + tool])
      .map((source) => ({
        source,
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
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

    // Prerendered pages default to `s-maxage=31536000`, so a shared cache such
    // as nginx keeps last deploy's HTML for a year. Keep hashed assets and
    // public files cacheable, but keep every page out of shared caches.
    const noStoreHtml = [
      {
        source:
          "/:path((?!_next/|api/|(?:data|emoji-data|ocr|upscale)/|.*opengraph-image$|.*\\.(?:ico|png|jpe?g|webp|svg|json|txt|xml|onnx|wasm|mjs)$).*)",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-cache, no-store, max-age=0, must-revalidate",
          },
        ],
      },
    ];

    return [...referrer, ...privateTools, ...inference, ...noStoreHtml];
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
