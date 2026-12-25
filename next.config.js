/* eslint-disable @typescript-eslint/no-require-imports */
const bundleAnalyzer = require("@next/bundle-analyzer");
const createNextIntlPlugin = require("next-intl/plugin");
const deploymentSha = process.env.GITHUB_SHA || process.env.DEPLOYMENT_SHA;
const isProduction = process.env.NODE_ENV === "production";

// One Content-Security-Policy for every response. Pages are prerendered, so a
// per-request nonce is impossible without making every page dynamic.
// - script-src needs 'unsafe-inline': Next.js streams the React Server
//   Component payload and its bootstrap as inline <script> blocks whose text
//   differs per page and per build, and the theme script in the root layout is
//   inline too. Nothing else is allowed: no remote origin and no eval in
//   production ('unsafe-eval' exists only for the development overlay).
// - style-src needs 'unsafe-inline' for React style attributes and next/font.
// - img-src blob:/data: and worker-src blob: cover the WebGL scene (canvas
//   textures); the site loads nothing from another origin.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isProduction ? "" : " ws: wss:"}`,
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProduction ? ["upgrade-insecure-requests"] : []),
].join("; ");

// Every feature the site does not use is denied. Only names that current
// browsers recognise are listed: an unknown name logs a console warning.
const permissionsPolicy = [
  "accelerometer",
  "autoplay",
  "camera",
  "display-capture",
  "encrypted-media",
  "geolocation",
  "gyroscope",
  "hid",
  "idle-detection",
  "magnetometer",
  "microphone",
  "midi",
  "payment",
  "picture-in-picture",
  "publickey-credentials-get",
  "screen-wake-lock",
  "serial",
  "usb",
  "xr-spatial-tracking",
]
  .map((feature) => `${feature}=()`)
  .join(", ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // No includeSubDomains and no preload: www.nimamoradirad.com has no valid
  // certificate and only redirects over plain HTTP, so forcing HTTPS on
  // subdomains would turn that redirect into a certificate error.
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: permissionsPolicy },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Frame-Options", value: "DENY" },
];

// Files in public/ keep their names between deployments, so they are cached
// for a bounded time and refreshed in the background. Hashed files under
// /_next/static (scripts, styles and the fonts emitted by next/font) are
// already served as immutable by Next.js. Generated files (llms.txt, the
// Markdown mirrors, share cards, manifests) set their own Cache-Control.
const DAY = 86_400;
const cacheFor = (maxAge, staleWhileRevalidate) => [
  {
    key: "Cache-Control",
    value: `public, max-age=${maxAge}, stale-while-revalidate=${staleWhileRevalidate}`,
  },
];

/** @type {import("next").NextConfig} */
const nextConfig = {
  // CI packages this server and its assets; Liara only runs the tested build.
  output: "standalone",
  deploymentId: deploymentSha,
  env: { DEPLOYMENT_SHA: deploymentSha || "development" },
  poweredByHeader: false,
  reactStrictMode: true,
  compress: true,
  images: {
    unoptimized: true,
  },
  compiler: {
    // Ship no debug logging; warnings and errors stay visible.
    removeConsole: isProduction ? { exclude: ["error", "warn"] } : false,
  },
  outputFileTracingExcludes: {
    "/*": [
      "./node_modules/@img/**",
      "./node_modules/sharp/**",
      "./node_modules/caniuse-lite/**",
      "./node_modules/baseline-browser-mapping/**",
    ],
  },
  turbopack: {
    root: process.cwd(),
  },
  experimental: {
    // lucide-react is optimised by Next.js itself. "radix-ui" re-exports every
    // primitive from one barrel file; without this entry the whole library
    // lands in the first-load JavaScript of every page.
    optimizePackageImports: [
      "lucide-react",
      "radix-ui",
      "@react-three/drei",
      "motion",
    ],
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        ...(deploymentSha
          ? [{ key: "X-Deployment-Sha", value: deploymentSha }]
          : []),
        ...securityHeaders,
      ],
    },
    {
      // Prerendered pages: always revalidate (ETag), never keep a stale copy in
      // a shared cache after a deployment. Paths with a dot are files.
      source: "/((?!_next/|api/|assets/)[^.]*)",
      headers: [
        { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
      ],
    },
    { source: "/assets/:path*", headers: cacheFor(DAY, 7 * DAY) },
    {
      // Icons: the favicon in the public root and the touch and manifest
      // icons under /icons.
      source: "/:icon([^/]+\\.(?:ico|png|svg))",
      headers: cacheFor(DAY, 7 * DAY),
    },
    { source: "/icons/:path*", headers: cacheFor(DAY, 7 * DAY) },
    {
      // The résumé is replaced under the same name: keep it fresh within an hour.
      source: "/nima-moradirad-resume.pdf",
      headers: cacheFor(3600, DAY),
    },
    {
      source: "/.well-known/security.txt",
      headers: [
        { key: "Content-Type", value: "text/plain; charset=utf-8" },
        ...cacheFor(DAY, 7 * DAY),
      ],
    },
  ],
};

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

module.exports = withBundleAnalyzer(withNextIntl(nextConfig));
