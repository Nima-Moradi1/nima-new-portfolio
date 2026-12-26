import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { portfolio } from "@/content/portfolio";

const project = (id: string) => {
  const match = portfolio.projects.find((item) => item.id === id);
  if (!match) throw new Error(`Project ${id} is missing from the catalog`);
  return match;
};

/** Pixel size of a WebP file, read from its header (lossy, lossless or extended). */
const webpSize = (publicPath: string) => {
  const file = readFileSync(join(process.cwd(), "public", publicPath));
  const format = file.toString("latin1", 12, 16);
  if (format === "VP8X") {
    return {
      width: file.readUIntLE(24, 3) + 1,
      height: file.readUIntLE(27, 3) + 1,
    };
  }
  if (format === "VP8L") {
    const bits = file.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return {
    width: file.readUInt16LE(26) & 0x3fff,
    height: file.readUInt16LE(28) & 0x3fff,
  };
};

describe("employer-focused content contract", () => {
  it("uses one name, one primary role and ordinary section destinations", () => {
    expect(portfolio.identity.name).toBe("Nima Moradirad");
    expect(portfolio.identity.role).toBe("Software Engineer & App Developer");
    expect(portfolio.identity.shortRole).toContain("Frontend Chapter Lead");
    expect(portfolio.identity.availability).not.toMatch(/6\+ years/);
    expect(portfolio.navigation.map((p) => p.href)).toEqual([
      "/#experience",
      "/#capabilities",
      "/#work",
      "/#contact",
    ]);
  });

  it("keeps both Hesabo positions, the Telsi role and the historical roles in order", () => {
    expect(portfolio.experience.map((p) => p.id)).toEqual([
      "hesabo",
      "hesabo-senior",
      "telsi",
      "basilica",
      "barname-negar",
      "kzi",
    ]);
    expect(portfolio.experience[0]).toMatchObject({
      period: "Apr 2026 – Present",
      role: "Frontend Chapter Lead",
      company: "Hesabo",
      companyUrl: "https://hesabo.com/",
    });
    expect(portfolio.experience[1]).toMatchObject({
      period: "Aug 2025 – Apr 2026",
      role: "Senior Frontend Developer",
    });
    expect(portfolio.experience[2]).toMatchObject({
      period: "Dec 2026 – Present",
      role: "Software Engineer",
      company: "Telsi",
      companyUrl: "https://telsi.co/",
    });
    expect(portfolio.experience[3].period).toBe("Mar 2024 – Mar 2025");
    expect(portfolio.experience[4].period).toBe("Jan 2023 – Mar 2024");
    expect(portfolio.experience[5].period).toBe("Dec 2020 – Sep 2022");
    // The current role lists six achievements; every other role stays shorter.
    expect(
      portfolio.experience.every(
        (p) => p.highlights.length >= 2 && p.highlights.length <= 6,
      ),
    ).toBe(true);
    expect(
      portfolio.experience.slice(1).every((p) => p.highlights.length <= 5),
    ).toBe(true);
    expect(portfolio.experience.every((p) => p.technologies.length > 0)).toBe(
      true,
    );
    // Only the two current employers carry a sentence of company context.
    expect(
      portfolio.experience.filter((p) => p.summary).map((p) => p.id),
    ).toEqual(["hesabo", "telsi"]);
  });

  it("leads with professional work in the agreed order", () => {
    expect(portfolio.projects.map((p) => p.id)).toEqual([
      "hesabo-platform",
      "robook",
      "boof",
      "telsi-erp",
      "telsi-app",
      "zino",
      "pts-guard",
      "3d-online-shop",
      "moradi-gallery",
      "lingo-learn",
    ]);
    expect(
      portfolio.projects.filter((p) => p.featured).map((p) => p.id),
    ).toEqual([
      "hesabo-platform",
      "robook",
      "boof",
      "telsi-erp",
      "telsi-app",
      "zino",
      "pts-guard",
    ]);
    expect(project("hesabo-platform").href).toBe("/projects/hesabo");
    expect(
      portfolio.projects
        .filter((p) => p.featured)
        .every((p) => p.role && p.period && p.impact.length >= 2),
    ).toBe(true);
  });

  it("publishes external links only for public projects", () => {
    expect(project("boof").badge).toBe("confidential");
    expect(project("telsi-erp").badge).toBe("internal");
    expect(project("telsi-app").badge).toBe("pre-release");
    for (const item of portfolio.projects.filter((p) => p.badge)) {
      expect(item.links, `${item.id} must not link out`).toEqual([]);
      expect(item.statusNote, `${item.id} explains its badge`).toBeTruthy();
    }
    // The 3D shop destination was withdrawn: the case study is the only link.
    expect(project("3d-online-shop").links).toEqual([]);

    expect(project("hesabo-platform").links.map((l) => l.href)).toEqual([
      "https://hesabo.com/",
      "https://hesabo.app/",
      "https://hesabo.com/how-to-install-application",
    ]);
    expect(project("robook").links.map((l) => l.href)).toEqual([
      "https://robook.co/",
      "https://robook.co/app",
      "https://play.google.com/store/apps/details?id=co.robook.app",
    ]);
    expect(project("zino").links.map((l) => l.href)).toEqual([
      "https://zinooshop.com/",
    ]);
    expect(project("pts-guard").links.map((l) => l.href)).toEqual([
      "https://ptsguardco.com/",
    ]);
    expect(project("lingo-learn").links.map((l) => l.href)).toEqual([
      "https://lingo-learn.ir/",
    ]);

    const links = portfolio.projects.flatMap((p) => p.links);
    expect(links.every((l) => l.href.startsWith("https://"))).toBe(true);
    expect(links.every((l) => l.id.length > 0 && l.label.length > 0)).toBe(
      true,
    );
    // `href` is the internal case study only; destinations live in `links`.
    expect(
      portfolio.projects.every((p) => !p.href || p.href.startsWith("/")),
    ).toBe(true);
  });

  it("drops the retired destination and verification fields from every project", () => {
    for (const item of portfolio.projects) {
      for (const field of [
        "requestedDestination",
        "liveVerified",
        "liveVerifiedAt",
        "walkthroughUrl",
        "sourceUrl",
        "companyUrl",
        "contribution",
      ]) {
        expect(item, `${item.id}.${field}`).not.toHaveProperty(field);
      }
    }
  });

  it("writes every case study as four or five short sections", () => {
    const studies = portfolio.projects.filter((p) => p.caseStudy);
    expect(studies).toHaveLength(9);
    for (const item of studies) {
      const sections = item.caseStudy?.sections ?? [];
      expect(sections.length, item.id).toBeGreaterThanOrEqual(4);
      expect(sections.length, item.id).toBeLessThanOrEqual(5);
      for (const section of sections) {
        expect(
          section.paragraphs.length,
          `${item.id}: ${section.title}`,
        ).toBeGreaterThanOrEqual(1);
        expect(
          section.paragraphs.length,
          `${item.id}: ${section.title}`,
        ).toBeLessThanOrEqual(3);
      }
    }
    expect(project("robook").caseStudy?.gallery).toHaveLength(2);
    expect(project("zino").caseStudy?.gallery).toHaveLength(2);
    expect(project("pts-guard").caseStudy?.gallery).toHaveLength(2);
  });

  it("keeps education, languages and capability evidence consistent", () => {
    expect(portfolio.education.institution).toBe(
      "Islamic Azad University, Tehran",
    );
    expect(JSON.stringify(portfolio.education)).not.toMatch(/20\d{2}/);
    expect(portfolio.education.languages).toEqual([
      "Persian (native)",
      "English (C1)",
    ]);
    expect(portfolio.capabilities).toHaveLength(8);
    const caseStudyPaths = portfolio.projects
      .filter((p) => p.caseStudy)
      .map((p) => p.href);
    for (const group of portfolio.capabilities) {
      expect(caseStudyPaths, `${group.id} evidence`).toContain(
        group.evidenceHref,
      );
    }
  });

  it("describes the AI-driven workflow in four steps with case-study proof", () => {
    expect(portfolio.aiEngineering.steps.map((s) => s.id)).toEqual([
      "architecture",
      "guardrails",
      "agents",
      "verification",
    ]);
    const caseStudyPaths = portfolio.projects
      .filter((p) => p.caseStudy)
      .map((p) => p.href);
    expect(portfolio.aiEngineering.proof.length).toBeGreaterThan(0);
    for (const item of portfolio.aiEngineering.proof) {
      expect(caseStudyPaths, `${item.id} proof`).toContain(item.href);
    }
  });

  it("keeps confidential MVPs and the removed project consistent", () => {
    expect(portfolio.projects.some((p) => p.id === "tarabari-nima")).toBe(
      false,
    );
    for (const id of ["moradi-gallery", "3d-online-shop"]) {
      const item = project(id);
      expect(item.status).toContain("MVP");
      expect(item.statusNote).toContain("confidential");
      expect(item.featured).toBe(false);
    }
    expect(portfolio.experience[0].highlights.join(" ")).toContain("17%");
  });

  it("follows the binding copy rules in every English string", () => {
    const copy = JSON.stringify(portfolio);
    expect(copy).not.toContain("—");
    // Emphasis markers must be balanced so no asterisk reaches the page.
    const walk = (value: unknown): string[] =>
      typeof value === "string"
        ? [value]
        : value && typeof value === "object"
          ? Object.values(value).flatMap(walk)
          : [];
    for (const text of walk(portfolio)) {
      expect((text.match(/\*\*/g) ?? []).length % 2, text).toBe(0);
    }
    // Only fields rendered through EmphasizedText may carry markers.
    for (const item of portfolio.projects) {
      for (const text of [
        item.title,
        item.summary,
        item.imageAlt,
        item.statusNote ?? "",
        item.caseStudy?.title ?? "",
        item.caseStudy?.caption ?? "",
        ...item.impact,
        ...(item.caseStudy?.gallery ?? []).flatMap((g) => [
          g.alt,
          g.caption ?? "",
        ]),
      ]) {
        expect(text, item.id).not.toContain("**");
      }
    }
    // Claims the content brief rules out.
    for (const banned of [
      /react native/i,
      /open[- ]source/i,
      /25\+/,
      // One-click WhatsApp links exist; a bot or automation does not.
      /whatsapp (bot|automation)/i,
      /warehouse|inventory/i,
      /6\+ years/i,
    ]) {
      expect(copy).not.toMatch(banned);
    }
  });

  it("declares the real pixel size of every project image", () => {
    // Cards and case studies reserve space from these numbers, so a wrong
    // value shifts the layout when the image loads.
    const images = portfolio.projects.flatMap((item) => [
      { src: item.image, width: item.imageWidth, height: item.imageHeight },
      ...(item.caseStudy?.gallery ?? []),
    ]);
    expect(images.length).toBeGreaterThan(portfolio.projects.length);
    for (const image of images) {
      expect(image.src, image.src).toMatch(/^\/assets\/projects\/.+\.webp$/);
      expect(webpSize(image.src), image.src).toEqual({
        width: image.width,
        height: image.height,
      });
    }
  });
});
