import type { MetadataRoute } from "next";
import { getLocalizedPath } from "@/i18n/paths";
import { getLocaleDirection, type AppLocale } from "@/i18n/routing";
import { getSeoMessages } from "@/lib/seo/catalog";
import { site } from "@/lib/site";

/** Icons drawn from the brand mark by `scripts/generate-icons.mjs`. */
export const manifestIcons: NonNullable<MetadataRoute.Manifest["icons"]> = [
  { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
  {
    src: "/icons/icon-192.png",
    sizes: "192x192",
    type: "image/png",
    purpose: "any",
  },
  {
    src: "/icons/icon-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "any",
  },
  {
    src: "/icons/icon-maskable-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
];

/** Web app manifest of one locale. The app identity is the same in all three. */
export function createManifest(locale: AppLocale): MetadataRoute.Manifest {
  const { manifest } = getSeoMessages(locale);
  const background = site.themeColors[site.defaultTheme];

  return {
    id: "/",
    name: manifest.name,
    short_name: manifest.shortName,
    description: manifest.description,
    start_url: getLocalizedPath(locale),
    scope: "/",
    lang: locale,
    dir: getLocaleDirection(locale),
    display: "standalone",
    background_color: background,
    theme_color: background,
    icons: manifestIcons,
  };
}

export function manifestResponse(manifest: MetadataRoute.Manifest) {
  return Response.json(manifest, {
    headers: {
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Content-Type": "application/manifest+json; charset=utf-8",
    },
  });
}
