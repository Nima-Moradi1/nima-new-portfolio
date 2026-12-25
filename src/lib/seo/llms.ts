import enCommon from "@/messages/en/common.json";
import {
  findCaseStudy,
  projectSlugs,
  type CaseStudyProject,
  type ProjectSlug,
} from "@/content/project-evidence";
import { CONTENT_UPDATED } from "@/lib/site";
import type { ExperienceItem, ProjectItem } from "@/types/portfolio";
import {
  getPortfolio,
  getProjectStatusLabel,
  getSectionLabels,
  plainText,
} from "./catalog";
import { getFaq, getSiteFacts } from "./facts";
import { absoluteUrl, caseStudyUrl, homeUrl, markdownMirrorPath } from "./urls";

/**
 * `/llms.txt`, `/llms-full.txt` and the Markdown mirror of each case study.
 * All three are generated from the English catalog at build time; the only
 * text written here is the scaffolding (section names and link labels).
 */

const LOCALE = "en";

/** Date ranges read as "Apr 2026 - Present" in plain text. */
const text = (value: string) => value.replaceAll("–", "-");
/** One line without Markdown emphasis, for link descriptions. */
const line = (value: string) => text(plainText(value));

const anchor = (id: string) => `${homeUrl(LOCALE)}#${id}`;
const link = (label: string, url: string, note?: string) =>
  `- [${label}](${url})${note ? `: ${note}` : ""}`;
const mirrorUrl = (slug: ProjectSlug) => absoluteUrl(markdownMirrorPath(slug));

function slugOf(project: ProjectItem): ProjectSlug | undefined {
  return projectSlugs.find((slug) => project.href === `/projects/${slug}`);
}

function experienceTitle(role: ExperienceItem): string {
  return text(`${role.role} at ${role.company} (${role.period})`);
}

function projectFacts(project: ProjectItem): string[] {
  const status = getProjectStatusLabel(LOCALE, project);
  return [
    `- Category: ${project.category}`,
    project.role ? `- Role: ${project.role}` : "",
    project.period ? `- Period: ${text(project.period)}` : "",
    status
      ? `- Status: ${status}${project.statusNote ? `. ${project.statusNote}` : ""}`
      : "",
    `- Stack: ${project.technologies.join(", ")}`,
    ...project.links.map((item) => `- ${item.label}: ${item.href}`),
  ].filter(Boolean);
}

/** Impact list and case-study sections, with headings at the given depth. */
function caseStudyBody(project: CaseStudyProject, depth: number): string[] {
  const heading = "#".repeat(depth);
  const labels = getSectionLabels(LOCALE);
  return [
    ...(project.impact.length
      ? [
          `${heading} ${labels.impact}`,
          project.impact.map((item) => `- ${text(item)}`).join("\n"),
        ]
      : []),
    ...project.caseStudy.sections.flatMap((section) => [
      `${heading} ${section.title}`,
      ...section.paragraphs.map(text),
    ]),
  ];
}

const join = (blocks: string[]) => `${blocks.filter(Boolean).join("\n\n")}\n`;

export function buildLlmsTxt(): string {
  const facts = getSiteFacts(LOCALE);
  const portfolio = getPortfolio(LOCALE);
  const labels = getSectionLabels(LOCALE);
  const faq = getFaq(LOCALE);

  return join([
    `# ${facts.name}`,
    `> ${facts.description}`,
    [
      `${facts.name} (Persian: ${facts.persianName}) works as ${facts.shortRole}.`,
      line(portfolio.identity.positioning),
      facts.availability,
      `Languages: ${facts.education.languages.join(", ")}.`,
    ].join(" "),
    `This file is generated from the content of ${homeUrl(LOCALE)}. Every project below links to a Markdown copy of its case study. Last updated: ${CONTENT_UPDATED}.`,
    "## About",
    [
      link(labels.about, anchor("about"), line(portfolio.about.paragraphs[0])),
      link(
        portfolio.aiEngineering.title,
        anchor("ai-engineering"),
        line(portfolio.aiEngineering.intro),
      ),
      link(
        labels.skills,
        anchor("capabilities"),
        `${portfolio.capabilities.map((group) => group.title).join("; ")}.`,
      ),
      link(
        faq.title,
        anchor("faq"),
        `${faq.items.length} short answers, starting with "${faq.items[0].question}"`,
      ),
    ].join("\n"),
    "## Experience",
    portfolio.experience
      .map((role) =>
        link(
          experienceTitle(role),
          anchor("experience"),
          line(role.highlights[0]),
        ),
      )
      .join("\n"),
    "## Projects",
    portfolio.projects
      .map((project) => {
        const slug = slugOf(project);
        const status = getProjectStatusLabel(LOCALE, project);
        const note = `${line(project.summary)}${status ? ` Status: ${status}.` : ""}`;
        return link(
          project.title,
          slug ? mirrorUrl(slug) : (project.links[0]?.href ?? anchor("work")),
          note,
        );
      })
      .join("\n"),
    "## Résumé",
    link(
      facts.resume.title,
      facts.resume.url,
      enCommon.ResumeDialog.description,
    ),
    "## Contact",
    [
      link(labels.contact, `mailto:${facts.email}`, facts.email),
      ...facts.socialLinks.map((item) => link(item.label, item.href)),
    ].join("\n"),
    "## Optional",
    [
      link(
        "Full content",
        absoluteUrl("/llms-full.txt"),
        "everything on the site in one Markdown file",
      ),
      link("Persian version", homeUrl("fa")),
      link("German version", homeUrl("de")),
      link("Sitemap", absoluteUrl("/sitemap.xml")),
    ].join("\n"),
  ]);
}

/** Markdown mirror of one case study, served at `/projects/<slug>.md`. */
export function buildCaseStudyMarkdown(slug: ProjectSlug): string {
  const facts = getSiteFacts(LOCALE);
  const project = findCaseStudy(getPortfolio(LOCALE).projects, slug);

  return join([
    `# ${project.caseStudy.title}`,
    `> ${line(project.summary)}`,
    [
      ...projectFacts(project),
      `- Author: ${facts.name}, ${facts.role}`,
      `- Web page: ${caseStudyUrl(LOCALE, slug)}`,
      `- Last updated: ${CONTENT_UPDATED}`,
    ].join("\n"),
    ...caseStudyBody(project, 2),
    "## More",
    [
      link(`All work by ${facts.name}`, absoluteUrl("/llms.txt")),
      link(facts.resume.title, facts.resume.url),
      link("Contact", `mailto:${facts.email}`, facts.email),
    ].join("\n"),
  ]);
}

export function buildLlmsFullTxt(): string {
  const facts = getSiteFacts(LOCALE);
  const portfolio = getPortfolio(LOCALE);
  const labels = getSectionLabels(LOCALE);
  const faq = getFaq(LOCALE);
  const { aiEngineering, about } = portfolio;
  const projectTitle = (href: string) =>
    portfolio.projects.find((project) => project.href === href)?.title ?? href;

  return join([
    `# ${facts.name}`,
    `> ${facts.description}`,
    [
      `- Name: ${facts.name} (Persian: ${facts.persianName})`,
      `- Role: ${facts.role}`,
      `- Current positions: ${facts.shortRole}`,
      `- Location and availability: ${facts.availability}`,
      `- ${labels.languages}: ${facts.education.languages.join(", ")}`,
      `- ${labels.education}: ${facts.education.title}, ${facts.education.institution}`,
      `- Email: ${facts.email}`,
      ...facts.socialLinks.map((item) => `- ${item.label}: ${item.href}`),
      `- ${facts.resume.title}: ${facts.resume.url}`,
      `- Website: ${homeUrl("en")} (Persian: ${homeUrl("fa")}, German: ${homeUrl("de")})`,
      `- Last updated: ${CONTENT_UPDATED}`,
    ].join("\n"),
    text(portfolio.identity.positioning),
    text(portfolio.identity.intro),

    `## ${labels.about}`,
    ...about.paragraphs.map(text),
    about.principles
      .map((item) => `- **${item.title}**: ${text(item.text)}`)
      .join("\n"),

    `## ${aiEngineering.title}`,
    text(aiEngineering.intro),
    aiEngineering.steps
      .map((step, index) => `${index + 1}. **${step.title}**: ${text(step.text)}`)
      .join("\n"),
    `### ${aiEngineering.proofTitle}`,
    aiEngineering.proof
      .map(
        (item) =>
          `- ${text(item.text)} ([${projectTitle(item.href)}](${absoluteUrl(item.href)}))`,
      )
      .join("\n"),

    `## ${labels.experience}`,
    ...portfolio.experience.flatMap((role) => [
      `### ${experienceTitle(role)}`,
      [
        role.location ? `- Location: ${role.location}` : "",
        role.companyUrl ? `- Company: ${role.companyUrl}` : "",
        role.technologies.length
          ? `- Stack: ${role.technologies.join(", ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
      role.summary ? text(role.summary) : "",
      role.highlights.map((item) => `- ${text(item)}`).join("\n"),
    ]),

    `## ${labels.work}`,
    ...portfolio.projects.flatMap((project) => {
      const slug = slugOf(project);
      return [
        `### ${project.title}`,
        text(project.summary),
        [
          ...projectFacts(project),
          slug ? `- Case study: ${caseStudyUrl(LOCALE, slug)}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
        ...(slug
          ? [
              `#### ${project.caseStudy?.title ?? project.title}`,
              ...caseStudyBody(findCaseStudy(portfolio.projects, slug), 4),
            ]
          : project.impact.length
            ? [project.impact.map((item) => `- ${text(item)}`).join("\n")]
            : []),
      ];
    }),

    `## ${labels.skills}`,
    ...portfolio.capabilities.flatMap((group) => [
      `### ${group.title}`,
      text(group.description),
      [
        `- Skills: ${group.skills.join(", ")}`,
        group.evidenceHref
          ? `- Evidence: [${projectTitle(group.evidenceHref)}](${absoluteUrl(group.evidenceHref)})`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    ]),

    `## ${labels.education} and ${labels.languages.toLowerCase()}`,
    [
      `- ${facts.education.title}, ${facts.education.institution}`,
      ...facts.education.languages.map((language) => `- ${language}`),
    ].join("\n"),

    `## ${faq.title}`,
    ...faq.items.flatMap((item) => [`### ${item.question}`, item.answer]),

    "## Links",
    [
      link("Website", homeUrl("en")),
      link(facts.resume.title, facts.resume.url),
      link("Email", `mailto:${facts.email}`, facts.email),
      ...facts.socialLinks.map((item) => link(item.label, item.href)),
      link("Index of this content", absoluteUrl("/llms.txt")),
    ].join("\n"),
  ]);
}
