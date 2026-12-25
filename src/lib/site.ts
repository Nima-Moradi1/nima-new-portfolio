import { routing, type AppLocale } from "@/i18n/routing";

const deploymentHost =
  process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
const configuredSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (deploymentHost
    ? deploymentHost.startsWith("http")
      ? deploymentHost
      : `https://${deploymentHost}`
    : "https://nimamoradirad.com");

/** Canonical origin, without a trailing slash. */
export const siteUrl = configuredSiteUrl.replace(/\/$/, "");

/**
 * Date of the last content change (ISO 8601). The sitemap `lastModified`, the
 * JSON-LD `dateModified` and the llms files all read this one constant, so
 * bump it whenever the message catalogs or the résumé change.
 */
export const CONTENT_UPDATED = "2026-12-25";

/**
 * Site facts that are not copy. Everything a reader sees (names, roles,
 * projects, experience, social profiles, the résumé path) comes from the
 * message catalogs through `@/lib/seo/catalog`, never from here.
 */
export const site = {
  origin: siteUrl,
  host: new URL(siteUrl).host,
  locales: routing.locales,
  defaultLocale: routing.defaultLocale,
  /** Open Graph locale of each site locale. */
  ogLocales: { en: "en_US", fa: "fa_IR", de: "de_DE" },
  /** Languages the owner speaks. German is a reader locale only. */
  spokenLanguages: ["fa", "en"],
  /** Language the résumé PDF is written in. */
  resumeLanguage: "en",
  location: { locality: "Tehran", countryCode: "IR" },
  /** Square portrait used for the Person entity. */
  portrait: { path: "/assets/nima-moradirad-portrait.webp", size: 640 },
  /**
   * Page background of each theme, mirrored from `--ink` in globals.css.
   * `defaultTheme` is what a first visit renders in either OS colour scheme.
   */
  themeColors: { dark: "#090b0a", light: "#f2f4ef" },
  defaultTheme: "dark",
  /** Brand tokens for generated images (share cards, icons). */
  brand: {
    ink: "#090b0a",
    surface: "#151a17",
    paper: "#f1f4ec",
    muted: "#a9b0a5",
    line: "#2a302c",
    signal: "#b8ff45",
  },
} as const satisfies {
  ogLocales: Record<AppLocale, string>;
  spokenLanguages: readonly AppLocale[];
  [key: string]: unknown;
};

export type SiteTheme = keyof typeof site.themeColors;
