import { screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { AboutSection } from "@/components/sections/about-section";
import { AiEngineeringSection } from "@/components/sections/ai-engineering-section";
import { CapabilitiesSection } from "@/components/sections/capabilities-section";
import { ExperienceSection } from "@/components/sections/experience-section";
import { ProjectsSection } from "@/components/sections/projects-section";
import { portfolio } from "@/content/portfolio";
import { renderWithIntl, testMessages } from "../helpers/render-with-intl";

// The locale-aware Link needs the Next.js app router, which unit tests do not
// mount. A plain anchor keeps the href and the accessible name under test.
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: ComponentProps<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const labels = testMessages.en.Employer;

function externalLinks(container: HTMLElement): HTMLAnchorElement[] {
  return [...container.querySelectorAll<HTMLAnchorElement>("a[href^='http']")];
}

function card(title: string): HTMLElement {
  const article = screen
    .getByRole("heading", { level: 3, name: title })
    .closest("article");
  if (!article) throw new Error(`No project card for ${title}`);
  return article;
}

describe("home page sections", () => {
  it("renders nine project cards in catalog order under the work section", () => {
    const { container } = renderWithIntl(<ProjectsSection />);

    expect(container.querySelector("section")).toHaveAttribute("id", "work");
    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(portfolio.projects.map((project) => project.title));
    // The title of a card is its one link to the case study.
    expect(
      screen
        .getAllByRole("link")
        .filter((link) => link.getAttribute("href")?.startsWith("/projects/"))
        .map((link) => link.textContent),
    ).toEqual(
      portfolio.projects.flatMap((project) =>
        project.href ? [project.title] : [],
      ),
    );
  });

  it("opens the one public link of a card in a new tab without an opener", () => {
    const { container } = renderWithIntl(<ProjectsSection />);
    const links = externalLinks(container);

    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      // A card shows the first public link; the case study lists them all.
      portfolio.projects.flatMap((project) =>
        project.links.slice(0, 1).map((link) => link.href),
      ),
    );
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(link.getAttribute("aria-label")).toContain("opens in a new tab");
    }
  });

  it("marks restricted projects with a neutral chip and no outbound link", () => {
    renderWithIntl(<ProjectsSection />);

    for (const [title, chip] of [
      ["Boof", labels.badges.confidential],
      ["Telsi ERP", labels.badges.internal],
      ["Telsi 2.0 (Tel30)", labels.badges["pre-release"]],
    ] as const) {
      const article = card(title);
      expect(within(article).getByText(chip)).toBeInTheDocument();
      expect(externalLinks(article)).toHaveLength(0);
      // A status chip states a fact. It is never announced as a warning.
      expect(
        article.querySelector("[role='alert'], [role='status']"),
      ).toBeNull();
    }
    expect(
      card("Boof").querySelector("[data-badge='confidential'] svg"),
    ).toHaveAttribute("aria-hidden", "true");
    expect(card("Hesabo").querySelector("[data-badge]")).toBeNull();
    expect(within(card("Moradi Gallery")).getByText("MVP")).toBeInTheDocument();
  });

  it("renders the AI-driven engineering block as its own labelled section", () => {
    const { container } = renderWithIntl(<AiEngineeringSection />);
    const section = container.querySelector("section");

    expect(section).toHaveAttribute("id", "ai-engineering");
    expect(section).toHaveAttribute("aria-labelledby", "ai-engineering-title");
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: portfolio.aiEngineering.title,
      }),
    ).toHaveAttribute("id", "ai-engineering-title");
    const steps = container.querySelectorAll("ol > li");
    expect(steps).toHaveLength(4);
    expect(
      [...steps].map((step) => step.querySelector("h3")?.textContent),
    ).toEqual(portfolio.aiEngineering.steps.map((step) => step.title));
    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual(portfolio.aiEngineering.proof.map((item) => item.href));
    expect(container.textContent).not.toContain("**");
  });

  it("renders six roles with company links only where a site is published", () => {
    const { container } = renderWithIntl(<ExperienceSection />);

    expect(container.querySelectorAll("article")).toHaveLength(6);
    expect(
      [...container.querySelectorAll("article")].map((article) => article.id),
    ).toEqual(portfolio.experience.map((role) => `experience-${role.id}`));
    expect(
      externalLinks(container).map((link) => link.getAttribute("href")),
    ).toEqual(
      portfolio.experience.flatMap((role) =>
        role.companyUrl ? [role.companyUrl] : [],
      ),
    );
    for (const link of externalLinks(container)) {
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    expect(container.textContent).not.toContain("**");
  });

  it("links each capability to an existing case study by project title", () => {
    const { container } = renderWithIntl(<CapabilitiesSection />);
    const articles = container.querySelectorAll("article");
    const titles = portfolio.projects.map((project) => project.title);

    expect(articles).toHaveLength(8);
    for (const article of articles) {
      const link = article.querySelector("a");
      expect(link?.getAttribute("href")).toMatch(/^\/projects\//);
      expect(titles).toContain(
        link?.textContent?.replace(`${labels.caseStudy}: `, ""),
      );
    }
  });

  it.each(["en", "fa", "de"] as const)(
    "shows the %s about section without a translation disclaimer",
    (locale) => {
      const { container } = renderWithIntl(<AboutSection />, { locale });

      expect(container.querySelector("section")).toHaveAttribute("id", "about");
      expect(container.querySelectorAll("h4")).toHaveLength(3);
      expect(container.textContent).not.toMatch(
        /AI[- ]assisted|machine translat|review pending/i,
      );
      expect(container.textContent).not.toContain("**");
    },
  );
});
