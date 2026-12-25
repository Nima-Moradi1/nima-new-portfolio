import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import portfolio from "@/messages/en/portfolio.json";
import type { PortfolioContent } from "@/types/portfolio";

const root = resolve(process.cwd(), "public");

function size(path: string) {
  return statSync(resolve(root, path)).size;
}

describe("optimized portfolio assets", () => {
  it("ships every project cover and gallery image as a compact WebP", () => {
    const images = (portfolio as PortfolioContent).projects.flatMap(
      ({ image, caseStudy }) => [
        image,
        ...(caseStudy?.gallery ?? []).map(({ src }) => src),
      ],
    );
    expect(images.length).toBeGreaterThanOrEqual(13);
    for (const image of images) {
      expect(image, `${image} must be WebP`).toMatch(/\.webp$/);
      expect(size(image.slice(1)), image).toBeLessThan(150_000);
    }
  });

  it("ships one compact senior-engineer painting texture", () => {
    expect(
      size("assets/hero/senior-engineer-systems-painting.webp"),
    ).toBeLessThan(250_000);
    expect(
      existsSync(
        resolve(root, "assets/hero/senior-engineer-systems-painting.png"),
      ),
    ).toBe(false);
  });

  it("includes one optimized résumé preview and the original two-page source PDF", () => {
    expect(size("assets/nima-moradirad-resume-preview.webp")).toBeLessThan(
      300_000,
    );
    expect(
      existsSync(resolve(root, "assets/nima-moradirad-resume-preview.png")),
    ).toBe(false);
    expect(
      existsSync(
        resolve(root, "assets/nima-moradirad-resume-preview-page-2.png"),
      ),
    ).toBe(false);
    expect(size("nima-moradirad-resume.pdf")).toBeGreaterThan(10_000);
    expect(size("nima-moradirad-resume.pdf")).toBeLessThan(300_000);
    const source = readFileSync(
      resolve(root, "nima-moradirad-resume.pdf"),
      "latin1",
    );
    expect(source.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  });
});
