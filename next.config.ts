import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  // Keep the pre-commit SEO build out of `.next`, which `next dev` fills with a
  // large dev cache. Sharing the directory forces every commit to delete that
  // cache before rebuilding.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Keep historical test archives out of deployments after retiring ZIP delivery.
  outputFileTracingExcludes: { "/*": ["./data/private-effects/**/*"] },
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      { source: "/tools/remove-ai-label", destination: "/tools/photo-metadata-remover?mode=ai", permanent: true },
      { source: "/zh/tools/remove-ai-label", destination: "/zh/tools/photo-metadata-remover?mode=ai", permanent: true },
      { source: "/tools/remove-location-from-photos", destination: "/tools/photo-metadata-remover?mode=location", permanent: true },
      { source: "/zh/tools/remove-location-from-photos", destination: "/zh/tools/photo-metadata-remover?mode=location", permanent: true },
    ];
  },
  async headers() {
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

    const security = {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
        ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=15552000" }] : []),
      ],
    };
    return [security, ...privateTools, ...inference, ...noStoreHtml];
  },
  // Avoid restoring stale chunk lists that trigger repeated HMR restarts on Windows.
  experimental: { turbopackFileSystemCacheForDev: false },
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
