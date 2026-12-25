import { describe, expect, it } from "vitest";
import { projectSlugs } from "@/content/project-evidence";
import {
  buildCaseStudyMarkdown,
  buildLlmsFullTxt,
  buildLlmsTxt,
} from "@/lib/seo/llms";
import { GET as getLlmsFull } from "@/app/llms-full.txt/route";
import { GET as getLlms } from "@/app/llms.txt/route";
import { GET as getMirror } from "@/app/projects/[file]/route";
import { plainText } from "@/lib/seo/catalog";
import { CONTENT_UPDATED, siteUrl } from "@/lib/site";
import enPortfolio from "@/messages/en/portfolio.json";
import enSeo from "@/messages/en/seo.json";
import { publishingViolations } from "../helpers/forbidden-terms";

const short = buildLlmsTxt();
const full = buildLlmsFullTxt();
const mirrors = projectSlugs.map((slug) => ({
  slug,
  text: buildCaseStudyMarkdown(slug),
}));
const everything = [short, full, ...mirrors.map((item) => item.text)];

/** The files write date ranges with a hyphen; the catalogs use an en dash. */
const asPublished = (value: string) => plainText(value).replaceAll("–", "-");

/** Targets of every Markdown link, `[label](target)`. */
function linkTargets(markdown: string): string[] {
  return [...markdown.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1]);
}

/** Root-relative paths in running text, such as "- Case study: /projects/x". */
function relativePaths(markdown: string): string[] {
  return markdown.match(/(?<=[\s(])\/[\w-][\w./-]*/g) ?? [];
}

describe("/llms.txt", () => {
  it("follows the llmstxt.org shape", () => {
    const [title, , summary] = short.split("\n");
    expect(title).toBe(`# ${enPortfolio.identity.name}`);
    expect(summary).toMatch(/^> \S/);
    expect(short.match(/^# /gm)).toHaveLength(1);
    expect(short.match(/^## .+$/gm)).toEqual([
      "## About",
      "## Experience",
      "## Projects",
      "## Résumé",
      "## Contact",
      "## Optional",
    ]);
    // Below the context paragraphs every line is a section or a link.
    const body = short.slice(short.indexOf("## About"));
    for (const row of body.split("\n").filter(Boolean))
      expect(row).toMatch(/^(## \S|- \[[^\]]+\]\([^)]+\))/);
  });

  it("lists every experience entry and every project", () => {
    for (const role of enPortfolio.experience) {
      expect(short).toContain(asPublished(role.role));
      expect(short).toContain(role.company);
      expect(short).toContain(asPublished(role.period));
    }
    for (const project of enPortfolio.projects)
      expect(short).toContain(`- [${project.title}](`);
    for (const group of enPortfolio.capabilities)
      expect(short).toContain(group.title);
  });

  it("links the Markdown mirror of every case study", () => {
    for (const slug of projectSlugs)
      expect(short).toContain(`(${siteUrl}/projects/${slug}.md)`);
    expect(short).toContain(`(${siteUrl}/llms-full.txt)`);
  });
});

describe("/llms-full.txt", () => {
  it("carries every experience entry with all of its highlights", () => {
    for (const role of enPortfolio.experience) {
      expect(full).toContain(
        `### ${asPublished(`${role.role} at ${role.company} (${role.period})`)}`,
      );
      for (const highlight of role.highlights)
        expect(full).toContain(highlight.replaceAll("–", "-"));
    }
  });

  it("carries every project with role, period, stack and the case-study text", () => {
    for (const project of enPortfolio.projects) {
      expect(full).toContain(`### ${project.title}`);
      expect(full).toContain(`- Stack: ${project.technologies.join(", ")}`);
      if ("role" in project && project.role)
        expect(full).toContain(`- Role: ${project.role}`);
      if ("period" in project && project.period)
        expect(full).toContain(`- Period: ${asPublished(project.period)}`);
      for (const link of project.links) expect(full).toContain(link.href);
      if (!("caseStudy" in project) || !project.caseStudy) continue;
      expect(full).toContain(project.caseStudy.title);
      for (const section of project.caseStudy.sections) {
        expect(full).toContain(`#### ${section.title}`);
        for (const paragraph of section.paragraphs)
          expect(full).toContain(paragraph.replaceAll("–", "-"));
      }
    }
  });

  it("carries the method, capabilities, education, languages and the FAQ", () => {
    expect(full).toContain(`## ${enPortfolio.aiEngineering.title}`);
    for (const step of enPortfolio.aiEngineering.steps)
      expect(full).toContain(`**${step.title}**`);
    for (const group of enPortfolio.capabilities) {
      expect(full).toContain(`### ${group.title}`);
      expect(full).toContain(`- Skills: ${group.skills.join(", ")}`);
    }
    expect(full).toContain(enPortfolio.education.institution);
    for (const language of enPortfolio.education.languages)
      expect(full).toContain(language);
    for (const item of enSeo.faq.items)
      expect(full).toContain(`### ${item.question}`);
    expect(full).toContain(`Last updated: ${CONTENT_UPDATED}`);
    expect(full).not.toMatch(/\{\w+\}/);
  });
});

describe("Markdown mirrors of the case studies", () => {
  it.each(mirrors)("mirrors /projects/$slug", ({ slug, text }) => {
    const project = enPortfolio.projects.find(
      (item) => "href" in item && item.href === `/projects/${slug}`,
    );
    expect(project && "caseStudy" in project).toBe(true);
    if (!project || !("caseStudy" in project) || !project.caseStudy) return;
    expect(text.startsWith(`# ${project.caseStudy.title}\n`)).toBe(true);
    expect(text).toContain(`${siteUrl}/projects/${slug}`);
    for (const section of project.caseStudy.sections)
      expect(text).toContain(`## ${section.title}`);
  });
});

describe("every generated file", () => {
  it("uses absolute links only", () => {
    for (const file of everything) {
      const targets = linkTargets(file);
      expect(targets.length).toBeGreaterThan(0);
      for (const target of targets)
        expect(target).toMatch(/^(https:\/\/|mailto:)\S+$/);
      expect(relativePaths(file)).toEqual([]);
      expect(file).not.toMatch(/http:\/\//);
    }
  });

  it("never publishes a phone number, a removed project or a confidential name", () => {
    for (const file of everything) expect(publishingViolations(file)).toEqual([]);
    // The check itself must bite, or the line above proves nothing.
    expect(publishingViolations("call +98 912 000 0000")).not.toEqual([]);
    expect(publishingViolations("see /projects/xo-arena")).not.toEqual([]);
  });

  it("is clean Markdown: no en or em dashes and a single trailing newline", () => {
    for (const file of everything) {
      expect(file).not.toMatch(/[–—]/);
      expect(file.endsWith("\n")).toBe(true);
      expect(file.endsWith("\n\n")).toBe(false);
      expect(file).not.toMatch(/\n{3,}/);
      expect(file).not.toContain("undefined");
    }
  });
});

describe("route handlers", () => {
  it("serve the generated text with its type and a bounded cache", async () => {
    const index = getLlms();
    expect(index.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(index.headers.get("cache-control")).toMatch(/^public, max-age=\d+/);
    expect(await index.text()).toBe(short);
    // Assistants that read a search index must be able to find the files.
    expect(index.headers.get("x-robots-tag")).toBeNull();

    const everythingFile = getLlmsFull();
    expect(await everythingFile.text()).toBe(full);
    expect(everythingFile.headers.get("link")).toBe(
      `<${siteUrl}/>; rel="canonical"`,
    );
  });

  it("serve each Markdown mirror and name its page as canonical", async () => {
    for (const { slug, text } of mirrors) {
      const response = await getMirror(new Request(`${siteUrl}/x`), {
        params: Promise.resolve({ file: `${slug}.md` }),
      });
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(
        "text/markdown; charset=utf-8",
      );
      expect(response.headers.get("link")).toBe(
        `<${siteUrl}/projects/${slug}>; rel="canonical"`,
      );
      expect(await response.text()).toBe(text);
    }
    const missing = await getMirror(new Request(`${siteUrl}/x`), {
      params: Promise.resolve({ file: "xo-arena.md" }),
    });
    expect(missing.status).toBe(404);
  });
});
