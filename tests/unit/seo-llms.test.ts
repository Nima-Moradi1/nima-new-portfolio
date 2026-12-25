import { describe, expect, it } from "vitest";
import { projectSlugs } from "@/content/project-evidence";
import enPortfolio from "@/messages/en/portfolio.json";
import {
  buildCaseStudyMarkdown,
  buildLlmsFullTxt,
  buildLlmsTxt,
} from "@/lib/seo/llms";

const forbidden = [/\+98/, /903\s?683/, /t\.me\//, /xo-arena/i, /emerald/i];

describe("llms.txt and llms-full.txt", () => {
  const short = buildLlmsTxt();
  const full = buildLlmsFullTxt();

  it("follows the llmstxt.org shape and links every case study", () => {
    expect(short.startsWith("# Nima Moradirad\n")).toBe(true);
    expect(short).toMatch(/^> .+/m);
    for (const slug of projectSlugs)
      expect(short).toContain(`/projects/${slug}.md`);
    for (const url of short.match(/\]\(([^)]+)\)/g) ?? [])
      expect(url).toMatch(/\]\((https:\/\/|mailto:)/);
  });

  it("carries every project and every employer in the full file", () => {
    for (const project of enPortfolio.projects)
      expect(full).toContain(project.title);
    for (const role of enPortfolio.experience)
      expect(full).toContain(role.company);
    expect(full.length).toBeGreaterThan(short.length * 3);
  });

  it("never publishes the phone number or a removed project", () => {
    const mirrors = projectSlugs.map(buildCaseStudyMarkdown).join("\n");
    for (const pattern of forbidden)
      expect(`${short}\n${full}\n${mirrors}`).not.toMatch(pattern);
  });
});
