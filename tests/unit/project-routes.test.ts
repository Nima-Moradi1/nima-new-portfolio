import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import {
  findCaseStudy,
  projectPath,
  projectSlugs,
  type ProjectSlug,
} from "@/content/project-evidence";
import { evidenceMetadata } from "@/lib/evidence-metadata";
import { clipDescription } from "@/lib/seo/metadata";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/site";
import type { PortfolioContent } from "@/types/portfolio";
import { testMessages } from "../helpers/render-with-intl";

const root = process.cwd();
const routesDirectory = join(root, "src/app/[locale]/projects");
const verifyScript = readFileSync(join(root, "deploy/verify.mjs"), "utf8");

/** Reads a `const name = [ "a", "b" ];` string list out of deploy/verify.mjs. */
function verifyList(name: string): string[] {
  const match = verifyScript.match(
    new RegExp(`const ${name} = \\[([^\\]]*)\\]`),
  );
  if (!match) throw new Error(`deploy/verify.mjs has no ${name} list`);
  return [...match[1].matchAll(/"([^"]+)"/g)].map(([, slug]) => slug);
}

// Projects that were published once. deploy/verify.mjs is the single list.
const removedSlugs = verifyList("removedSlugs");

describe("case-study routes", () => {
  it("lists the nine case studies in display order", () => {
    expect([...projectSlugs]).toEqual([
      "hesabo",
      "robook",
      "boof",
      "telsi-erp",
      "telsi-app",
      "zino",
      "pts-guard",
      "3d-online-shop",
      "moradi-gallery",
    ]);
  });

  it("has exactly one route folder per slug and none for removed projects", () => {
    const folders = readdirSync(routesDirectory, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => !name.startsWith("["));
    expect(folders.sort()).toEqual([...projectSlugs].sort());
    for (const slug of projectSlugs) {
      expect(existsSync(join(routesDirectory, slug, "page.tsx")), slug).toBe(
        true,
      );
    }
    for (const slug of removedSlugs) {
      expect(existsSync(join(routesDirectory, slug)), slug).toBe(false);
    }
  });

  it.each(routing.locales)(
    "resolves every slug to case-study content in the %s catalog",
    (locale) => {
      const { projects } = testMessages[locale].Portfolio as PortfolioContent;
      expect(projects.filter((p) => p.caseStudy).map((p) => p.href)).toEqual(
        projectSlugs.map(projectPath),
      );
      expect(
        projects.filter((p) => p.href).every((p) => p.caseStudy),
        "a project with a case-study path needs case-study content",
      ).toBe(true);
      for (const slug of projectSlugs) {
        const project = findCaseStudy(projects, slug);
        expect(project.caseStudy.title.length, slug).toBeGreaterThan(0);
      }
    },
  );

  it("fails loudly for a slug without content", () => {
    expect(() => findCaseStudy([], "hesabo")).toThrow(/\/projects\/hesabo/);
  });

  it.each(projectSlugs)(
    "derives the metadata of %s from the catalog and keeps its cover as a share image",
    (slug: ProjectSlug) => {
      const project = findCaseStudy(
        (testMessages.en.Portfolio as PortfolioContent).projects,
        slug,
      );
      const metadata = evidenceMetadata(slug, "en");
      expect(metadata.title).toBe(project.caseStudy.title);
      expect(metadata.description).toBe(clipDescription(project.summary));
      expect(metadata.alternates?.canonical).toBe(projectPath(slug));
      expect(metadata.openGraph?.images).toEqual([
        {
          url: project.image,
          width: project.imageWidth,
          height: project.imageHeight,
          alt: project.imageAlt,
        },
      ]);
    },
  );

  it("lists the home page and every case study in the sitemap for every locale", () => {
    const urls = sitemap().map((entry) => entry.url);
    const expected = routing.locales.flatMap((locale) => {
      const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
      return [
        `${siteUrl}${prefix || "/"}`,
        ...projectSlugs.map(
          (slug) => `${siteUrl}${prefix}${projectPath(slug)}`,
        ),
      ];
    });
    expect([...urls].sort()).toEqual([...expected].sort());
  });

  it("keeps the deploy verifier in step with the registry", () => {
    expect(verifyList("caseStudySlugs")).toEqual([...projectSlugs]);
    // These four routes must keep answering 404 after every deploy.
    expect(removedSlugs).toEqual(
      expect.arrayContaining([
        "azita-mohajer",
        "tarabari-nima",
        "xo-arena",
        "emerald-case",
      ]),
    );
    for (const slug of projectSlugs) {
      expect(removedSlugs).not.toContain(slug);
    }
  });

  it("leaves no content, asset or sitemap entry behind for a removed project", () => {
    const urls = sitemap().map((entry) => entry.url);
    for (const slug of removedSlugs) {
      expect(
        existsSync(join(root, "public/assets/projects", slug)),
        `${slug} assets`,
      ).toBe(false);
      expect(
        urls.some((url) => url.includes(slug)),
        `${slug} sitemap`,
      ).toBe(false);
      for (const locale of routing.locales) {
        expect(
          JSON.stringify(testMessages[locale]).includes(slug),
          `${slug} in the ${locale} catalog`,
        ).toBe(false);
        expect(
          existsSync(join(root, "src/messages", locale, `${slug}.json`)),
          `${slug} ${locale} messages`,
        ).toBe(false);
      }
    }
  });
});
