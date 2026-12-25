import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import {
  findCaseStudy,
  projectPath,
  projectSlugs,
  type ProjectSlug,
} from "@/content/project-evidence";
import { getLocalizedPath } from "@/i18n/paths";
import { routing, type AppLocale } from "@/i18n/routing";
import { getPortfolio, getSeoMessages } from "@/lib/seo/catalog";
import { getFaq } from "@/lib/seo/facts";
import {
  caseStudyGraph,
  homeGraph,
  serializeJsonLd,
  type JsonLdGraph,
} from "@/lib/seo/json-ld";
import {
  MAX_DESCRIPTION_LENGTH,
  caseStudyMetadata,
  clipDescription,
  notFoundMetadata,
  siteMetadata,
  siteViewport,
} from "@/lib/seo/metadata";
import { currentEmployerIds, workSchemas } from "@/lib/seo/project-schema";
import { indexablePaths, schemaIds } from "@/lib/seo/urls";
import { CONTENT_UPDATED, site, siteUrl } from "@/lib/site";
import { publishingViolations } from "../helpers/forbidden-terms";

type Route = { locale: AppLocale; pathname: string; slug?: ProjectSlug };

const routes: Route[] = routing.locales.flatMap((locale) =>
  indexablePaths.map((path) => ({ locale, ...path })),
);

const routeName = ({ locale, pathname }: Route) =>
  getLocalizedPath(locale, pathname);

function metadataOf({ locale, slug }: Route): Metadata {
  return slug ? caseStudyMetadata(slug, locale) : siteMetadata(locale);
}

/** The title a browser shows: page titles go through the layout template. */
function renderedTitle(route: Route): string {
  const layout = siteMetadata(route.locale).title;
  if (
    !layout ||
    typeof layout === "string" ||
    !("default" in layout) ||
    !("template" in layout)
  )
    throw new Error("The layout metadata needs a default title and a template");
  if (!route.slug) return layout.default;
  return String(layout.template).replace(
    "%s",
    String(metadataOf(route).title),
  );
}

describe("metadata of every route in every locale", () => {
  it("covers the home page and the eight case studies in three locales", () => {
    expect(routes).toHaveLength(3 * (1 + projectSlugs.length));
  });

  it("gives every page a unique title", () => {
    const titles = routes.map(renderedTitle);
    expect(new Set(titles).size).toBe(titles.length);
    expect(renderedTitle({ locale: "en", pathname: "/" })).toBe(
      "Nima Moradirad | Software Engineer & App Developer",
    );
    expect(
      renderedTitle({ locale: "en", pathname: "/projects/hesabo", slug: "hesabo" }),
    ).toMatch(/ \| Nima Moradirad$/);
    for (const title of titles) expect(title).not.toMatch(/[–—]/);
  });

  it.each(routes.map((route) => [routeName(route), route] as const))(
    "%s has a description, canonical, hreflang and share cards",
    (_name, route) => {
      const metadata = metadataOf(route);
      const description = String(metadata.description);
      expect(description.length).toBeGreaterThan(50);
      expect(description.length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
      expect(description).not.toContain("**");

      expect(metadata.alternates?.canonical).toBe(routeName(route));
      expect(metadata.alternates?.languages).toEqual({
        en: getLocalizedPath("en", route.pathname),
        fa: getLocalizedPath("fa", route.pathname),
        de: getLocalizedPath("de", route.pathname),
        "x-default": getLocalizedPath("en", route.pathname),
      });
      // The résumé is offered as an alternate representation of the owner.
      expect(metadata.alternates?.types).toEqual({
        "application/pdf": [
          {
            url: "/nima-moradirad-resume.pdf",
            title: getSeoMessages(route.locale).resume.title,
          },
        ],
      });

      const openGraph = metadata.openGraph as Record<string, unknown>;
      expect(openGraph.url).toBe(routeName(route));
      expect(openGraph.locale).toBe(site.ogLocales[route.locale]);
      expect(openGraph.alternateLocale).toHaveLength(2);
      expect(openGraph.alternateLocale).not.toContain(openGraph.locale);
      expect(openGraph.siteName).toBe(getSeoMessages(route.locale).siteName);
      const [card] = openGraph.images as Array<Record<string, unknown>>;
      expect(card).toMatchObject({
        url: `/og/${route.slug ?? "home"}.png`,
        width: 1200,
        height: 630,
        type: "image/png",
      });
      expect(String(card.alt).length).toBeGreaterThan(10);

      const twitter = metadata.twitter as Record<string, unknown>;
      expect(twitter.card).toBe("summary_large_image");
      expect(twitter.images).toEqual([card]);
    },
  );

  it("keeps the layout metadata complete", () => {
    for (const locale of routing.locales) {
      const metadata = siteMetadata(locale);
      expect(String(metadata.metadataBase)).toBe(`${siteUrl}/`);
      expect(metadata.robots).toMatchObject({ index: true, follow: true });
      expect(metadata.formatDetection).toMatchObject({ telephone: false });
      expect(metadata.manifest).toBe(
        getLocalizedPath(locale, "/manifest.webmanifest"),
      );
      expect(metadata.authors).toEqual([
        expect.objectContaining({ name: getPortfolio(locale).identity.name }),
      ]);
    }
  });

  it("marks the 404 page as noindex with its own title", () => {
    const titles = routing.locales.map((locale) => {
      const metadata = notFoundMetadata(locale);
      expect(metadata.robots).toEqual({ index: false, follow: true });
      expect(metadata.alternates).toEqual({});
      expect(metadata.title).toBe(getSeoMessages(locale).notFound.title);
      return metadata.title;
    });
    expect(new Set(titles).size).toBe(routing.locales.length);
  });

  it("declares one theme colour per colour scheme", () => {
    expect(siteViewport.themeColor).toEqual([
      { media: "(prefers-color-scheme: dark)", color: site.themeColors.dark },
      { media: "(prefers-color-scheme: light)", color: site.themeColors.dark },
    ]);
  });

  it("cuts long descriptions at a word boundary", () => {
    const long = "word ".repeat(60).trim();
    const clipped = clipDescription(long);
    expect(clipped.length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
    expect(clipped.endsWith("word…")).toBe(true);
    expect(clipDescription("A **short** one.")).toBe("A short one.");
  });
});

type Node = Record<string, unknown>;

/** Serialises a graph as the page does and parses it back. */
function parse(graph: JsonLdGraph): { nodes: Node[]; raw: string } {
  const raw = serializeJsonLd(graph);
  const parsed = JSON.parse(raw) as { "@context": string; "@graph": Node[] };
  expect(parsed["@context"]).toBe("https://schema.org");
  return { nodes: parsed["@graph"], raw };
}

const byType = (nodes: Node[], type: string) =>
  nodes.filter((node) => node["@type"] === type);

function one(nodes: Node[], type: string): Node {
  const matches = byType(nodes, type);
  expect(matches, type).toHaveLength(1);
  return matches[0];
}

/** Every `{ "@id": ... }` reference anywhere in a value. */
function references(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(references);
  if (!value || typeof value !== "object") return [];
  const node = value as Node;
  const keys = Object.keys(node);
  if (keys.length === 1 && typeof node["@id"] === "string")
    return [node["@id"]];
  return Object.values(node).flatMap(references);
}

/** Checks that hold for the graph of any page. */
function expectSoundGraph(nodes: Node[], raw: string, locale: AppLocale) {
  // The script element cannot be closed or reopened by a catalog string.
  expect(raw).not.toMatch(/[<>&]/);

  const ids = nodes.map((node) => node["@id"]);
  for (const node of nodes) {
    expect(typeof node["@type"]).toBe("string");
    expect(String(node["@id"])).toMatch(/^https:\/\/nimamoradirad\.com\//);
  }
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of nodes.flatMap(references)) expect(ids).toContain(id);

  expect(publishingViolations(raw)).toEqual([]);
  expect(raw).not.toMatch(/"telephone"|"faxNumber"/);
  expect(raw).not.toContain("undefined");

  const portfolio = getPortfolio(locale);
  const person = one(nodes, "Person");
  expect(person["@id"]).toBe(schemaIds.person);
  expect(person.name).toBe(portfolio.identity.name);
  expect(person.alternateName).toBe(
    getPortfolio(locale === "fa" ? "en" : "fa").identity.name,
  );
  expect(person.jobTitle).toBe(portfolio.identity.role);
  expect(person.email).toBe(portfolio.identity.email);
  expect(person.sameAs).toEqual(portfolio.socialLinks.map((link) => link.href));
  expect(person.sameAs).toEqual([
    expect.stringContaining("linkedin.com/in/"),
    expect.stringContaining("github.com/"),
  ]);
  // German is a reader locale, not a language the owner speaks.
  expect(person.knowsLanguage).toEqual(["fa", "en"]);
  expect((person.knowsAbout as string[]).length).toBeGreaterThan(10);
  expect(person.address).toMatchObject({
    "@type": "PostalAddress",
    addressLocality: "Tehran",
    addressCountry: "IR",
  });
  expect(person.alumniOf).toMatchObject({
    "@type": "CollegeOrUniversity",
    name: portfolio.education.institution,
  });
  expect(person.hasOccupation).toMatchObject({ "@type": "Occupation" });
  expect(person.image).toMatchObject({
    "@type": "ImageObject",
    url: `${siteUrl}/assets/nima-moradirad-portrait.webp`,
  });

  const employers = byType(nodes, "Organization");
  expect(person.worksFor).toEqual(
    currentEmployerIds.map((id) => ({ "@id": schemaIds.organization(id) })),
  );
  expect(employers.map((node) => node.url)).toEqual([
    "https://hesabo.com/",
    "https://telsi.co/",
  ]);
  for (const id of currentEmployerIds) {
    const role = portfolio.experience.find((item) => item.id === id);
    // `worksFor` is only true while the period of the role is still open.
    expect(role?.period).not.toMatch(/\d{4}\s*$/);
    expect(employers.map((node) => node.name)).toContain(role?.company);
  }

  const resume = one(nodes, "DigitalDocument");
  expect(person.subjectOf).toEqual({ "@id": resume["@id"] });
  expect(resume).toMatchObject({
    url: `${siteUrl}/nima-moradirad-resume.pdf`,
    encodingFormat: "application/pdf",
    inLanguage: "en",
    dateModified: CONTENT_UPDATED,
  });

}

describe("structured data of the home page", () => {
  it.each(routing.locales)("%s: one sound graph", (locale) => {
    const { nodes, raw } = parse(homeGraph(locale));
    expectSoundGraph(nodes, raw, locale);
    const portfolio = getPortfolio(locale);
    const home = `${siteUrl}${getLocalizedPath(locale)}`;

    expect(byType(nodes, "WebSite")).toHaveLength(1);
    expect(one(nodes, "WebSite")).toMatchObject({
      "@id": schemaIds.website,
      url: `${siteUrl}/`,
      inLanguage: ["en", "fa", "de"],
    });

    const profile = one(nodes, "ProfilePage");
    expect(profile).toMatchObject({
      url: home,
      inLanguage: locale,
      dateModified: CONTENT_UPDATED,
      mainEntity: { "@id": schemaIds.person },
    });

    const list = one(nodes, "ItemList");
    const items = list.itemListElement as Node[];
    expect(list.numberOfItems).toBe(portfolio.projects.length);
    expect(items.map((item) => item.name)).toEqual(
      portfolio.projects.map((project) => project.title),
    );
    expect(items.map((item) => item.position)).toEqual(
      portfolio.projects.map((_, index) => index + 1),
    );
    for (const item of items) expect(String(item.url)).toMatch(/^https:\/\//);
    for (const slug of projectSlugs)
      expect(items.map((item) => item.url)).toContain(
        `${siteUrl}${getLocalizedPath(locale, projectPath(slug))}`,
      );

    // The FAQ data is exactly the visible FAQ.
    const faq = one(nodes, "FAQPage");
    const visible = getFaq(locale).items;
    expect(visible.length).toBeGreaterThanOrEqual(5);
    expect(visible.length).toBeLessThanOrEqual(7);
    expect(faq.mainEntity).toEqual(
      visible.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    );
    for (const item of visible) {
      expect(item.answer).not.toMatch(/\{\w+\}/);
      expect(item.answer).not.toMatch(/[–—]/);
    }
  });

  it("keeps the same questions, in the same order, in every locale", () => {
    const ids = routing.locales.map((locale) =>
      getFaq(locale).items.map((item) => item.id),
    );
    expect(ids[1]).toEqual(ids[0]);
    expect(ids[2]).toEqual(ids[0]);
    expect(new Set(ids[0]).size).toBe(ids[0].length);
  });
});

describe("structured data of the case studies", () => {
  const cases = routing.locales.flatMap((locale) =>
    projectSlugs.map((slug) => ({ locale, slug })),
  );

  it.each(cases)("$locale /projects/$slug: one sound graph", ({ locale, slug }) => {
    const { nodes, raw } = parse(caseStudyGraph(slug, locale));
    expectSoundGraph(nodes, raw, locale);
    const project = findCaseStudy(getPortfolio(locale).projects, slug);
    const url = `${siteUrl}${getLocalizedPath(locale, projectPath(slug))}`;
    const home = `${siteUrl}${getLocalizedPath(locale)}`;

    const page = one(nodes, "WebPage");
    expect(page).toMatchObject({
      url,
      name: project.caseStudy.title,
      inLanguage: locale,
      dateModified: CONTENT_UPDATED,
    });

    const crumbs = one(nodes, "BreadcrumbList").itemListElement as Node[];
    expect(crumbs.map((crumb) => crumb.position)).toEqual([1, 2, 3]);
    expect(crumbs.map((crumb) => crumb.item)).toEqual([
      home,
      `${home}#work`,
      url,
    ]);
    expect(crumbs[2].name).toBe(project.title);

    const schema = workSchemas[slug];
    const work = nodes.find((node) => node["@id"] === schemaIds.work(locale, slug));
    expect(work).toBeDefined();
    if (!work) return;
    expect(work["@type"]).toBe(schema.type);
    expect(work.name).toBe(project.title);
    expect(work[schema.credit]).toEqual({ "@id": schemaIds.person });
    expect(work.image).toBe(`${siteUrl}${project.image}`);
    expect(work.keywords).toBe(project.technologies.join(", "));
    expect(work.dateModified).toBe(CONTENT_UPDATED);
    expect(work.inLanguage).toBeDefined();
    expect(String(work.url)).toMatch(/^https:\/\//);

    // Work that nobody can open is never described as a product.
    if (project.badge) expect(work["@type"]).toBe("CreativeWork");
    if (schema.type === "SoftwareApplication") {
      expect(work.applicationCategory).toBeTruthy();
      expect(work.operatingSystem).toBeTruthy();
      expect(project.links.length).toBeGreaterThan(0);
    }
  });

  it("models a public site as a WebSite and products as applications", () => {
    expect(workSchemas["pts-guard"].type).toBe("WebSite");
    expect(workSchemas.hesabo.type).toBe("SoftwareApplication");
    expect(workSchemas.boof.type).toBe("CreativeWork");
    expect(workSchemas["telsi-app"].type).toBe("CreativeWork");
  });
});

describe("serializeJsonLd", () => {
  it("escapes the characters that could end the script element", () => {
    const raw = serializeJsonLd({
      "@context": "https://schema.org",
      "@graph": [{ "@type": "Thing", name: "</script><script>alert(1)&" }],
    });
    expect(raw).not.toMatch(/[<>&]/);
    expect(JSON.parse(raw)["@graph"][0].name).toBe(
      "</script><script>alert(1)&",
    );
  });
});
