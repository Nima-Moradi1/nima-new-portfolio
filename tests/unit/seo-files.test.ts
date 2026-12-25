import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import robots, { namedCrawlers } from "@/app/robots";
import sitemap from "@/app/sitemap";
import { projectSlugs } from "@/content/project-evidence";
import { routing } from "@/i18n/routing";
import { createManifest, manifestIcons } from "@/lib/create-manifest";
import { getPortfolio, getSeoMessages } from "@/lib/seo/catalog";
import { siteMetadata } from "@/lib/seo/metadata";
import { shareImageFiles } from "@/lib/seo/urls";
import { CONTENT_UPDATED, site, siteUrl } from "@/lib/site";

const publicFile = (path: string) => join(process.cwd(), "public", path);

/** Width and height of a PNG file, read from its IHDR chunk. */
function pngSize(path: string) {
  const file = readFileSync(publicFile(path));
  expect(file.toString("latin1", 1, 4), path).toBe("PNG");
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
}

describe("robots.txt", () => {
  const { rules, sitemap: sitemapUrl } = robots();
  const list = Array.isArray(rules) ? rules : [rules];

  it("allows everything and links the sitemap", () => {
    expect(sitemapUrl).toBe(`${siteUrl}/sitemap.xml`);
    for (const rule of list) {
      expect(rule.allow).toBe("/");
      expect(rule.disallow).toBeUndefined();
    }
    expect(list[0].userAgent).toBe("*");
  });

  it("names the major search and AI crawlers", () => {
    const named = list.flatMap((rule) => rule.userAgent ?? []);
    for (const crawler of [
      "Googlebot",
      "Bingbot",
      "GPTBot",
      "OAI-SearchBot",
      "ChatGPT-User",
      "ClaudeBot",
      "Claude-User",
      "PerplexityBot",
      "Google-Extended",
      "Applebot-Extended",
      "CCBot",
    ])
      expect(named).toContain(crawler);
    expect(new Set(namedCrawlers).size).toBe(namedCrawlers.length);
  });
});

describe("sitemap.xml", () => {
  const entries = sitemap();

  it("lists every page of every locale once", () => {
    expect(entries).toHaveLength(
      routing.locales.length * (1 + projectSlugs.length),
    );
    expect(new Set(entries.map((entry) => entry.url)).size).toBe(
      entries.length,
    );
  });

  it("gives every entry alternates, one content date and existing images", () => {
    for (const entry of entries) {
      expect(Object.keys(entry.alternates?.languages ?? {})).toEqual([
        "en",
        "fa",
        "de",
        "x-default",
      ]);
      expect(Object.values(entry.alternates?.languages ?? {})).toContain(
        entry.url,
      );
      expect(entry.lastModified).toEqual(new Date(CONTENT_UPDATED));
      expect(entry.images?.length).toBeGreaterThan(0);
      for (const image of entry.images ?? []) {
        expect(image.startsWith(`${siteUrl}/`)).toBe(true);
        expect(existsSync(publicFile(image.slice(siteUrl.length))), image).toBe(
          true,
        );
      }
    }
  });
});

describe("security.txt", () => {
  const fields = Object.fromEntries(
    readFileSync(publicFile(".well-known/security.txt"), "utf8")
      .trim()
      .split("\n")
      .map((row) => {
        const [name, ...value] = row.split(": ");
        return [name, value.join(": ")];
      }),
  );

  it("states the contact, the languages and its own address", () => {
    expect(fields.Contact).toBe(`mailto:${getPortfolio("en").identity.email}`);
    // The languages the owner reads reports in: the two he speaks.
    expect(fields["Preferred-Languages"].split(", ").sort()).toEqual(
      [...site.spokenLanguages].sort(),
    );
    expect(fields.Canonical).toBe(`${siteUrl}/.well-known/security.txt`);
  });

  it("expires after the last content change and within one year of it", () => {
    const updated = new Date(CONTENT_UPDATED).getTime();
    const expires = new Date(fields.Expires).getTime();
    const year = 366 * 24 * 60 * 60 * 1000;
    expect(expires).toBeGreaterThan(updated);
    expect(expires - updated).toBeLessThanOrEqual(year);
  });
});

describe("icons and manifests", () => {
  it("ships every icon at its stated size", () => {
    expect(pngSize("icons/icon-192.png")).toEqual({ width: 192, height: 192 });
    expect(pngSize("icons/icon-512.png")).toEqual({ width: 512, height: 512 });
    expect(pngSize("icons/icon-maskable-512.png")).toEqual({
      width: 512,
      height: 512,
    });
    expect(pngSize("icons/apple-touch-icon.png")).toEqual({
      width: 180,
      height: 180,
    });
    // An .ico file starts with a reserved zero word and the type 1 (icon).
    const ico = readFileSync(publicFile("favicon.ico"));
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1]);
    expect(existsSync(publicFile("favicon.svg"))).toBe(true);
  });

  it("links existing icons from the metadata and the manifest", () => {
    const icons = siteMetadata("en").icons as {
      icon: Array<{ url: string }>;
      apple: Array<{ url: string }>;
    };
    for (const { url } of [...icons.icon, ...icons.apple])
      expect(existsSync(publicFile(url)), url).toBe(true);
    for (const icon of manifestIcons)
      expect(existsSync(publicFile(icon.src)), icon.src).toBe(true);
    expect(manifestIcons.map((icon) => icon.purpose)).toContain("maskable");
  });

  it.each(routing.locales)("builds the %s manifest from the catalog", (locale) => {
    const manifest = createManifest(locale);
    expect(manifest.name).toBe(getSeoMessages(locale).manifest.name);
    expect(manifest.lang).toBe(locale);
    expect(manifest.dir).toBe(locale === "fa" ? "rtl" : "ltr");
    expect(manifest.start_url).toBe(locale === "en" ? "/" : `/${locale}`);
    expect(manifest.theme_color).toBe(site.themeColors.dark);
  });

  it("names one share card per page", () => {
    expect(shareImageFiles).toEqual([
      "home.png",
      ...projectSlugs.map((slug) => `${slug}.png`),
    ]);
  });
});
