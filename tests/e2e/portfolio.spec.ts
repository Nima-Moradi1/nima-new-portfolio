import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const caseStudySlugs = [
  "hesabo",
  "robook",
  "boof",
  "telsi-erp",
  "telsi-app",
  "zino",
  "pts-guard",
  "3d-online-shop",
  "moradi-gallery",
];
const externalInMain = "main a[href^='http']";

test("shows useful content immediately, with all roles and direct contact", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Nima Moradirad Software Engineer & App Developer",
    }),
  ).toBeVisible();
  await expect(page.locator(".landing-preloader")).toHaveCount(0);
  expect(
    await page
      .locator("main > section[id]")
      .evaluateAll((es) => es.map((e) => e.id)),
  ).toEqual([
    "top",
    "experience",
    "capabilities",
    "ai-engineering",
    "work",
    "about",
    "contact",
  ]);
  await expect(
    page.locator("#ai-engineering").getByRole("heading", { level: 2 }),
  ).toHaveText("AI-driven engineering");
  await expect(page.locator("#ai-engineering ol > li")).toHaveCount(4);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator("#experience article")).toHaveCount(6);
  for (const role of await page.locator("#experience article").all())
    await expect(role).toBeVisible();
  const titles = await page.locator("#work h3").allTextContents();
  expect(titles).toEqual([
    "Hesabo",
    "Robook",
    "Boof",
    "Telsi ERP",
    "Telsi 2.0 (Tel30)",
    "PTS Guard",
    "3D Online Shop",
    "Moradi Gallery",
    "Lingo Learn",
  ]);
  // Every outbound link on the page opens a new tab without an opener.
  for (const link of await page.locator(externalInMain).all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  await expect(page.locator("main")).not.toContainText(
    /AI-assisted translation/i,
  );
  // Every project link on the page leads to a published case study.
  expect(
    await page
      .locator("main a[href*='/projects/']")
      .evaluateAll((links) =>
        [...new Set(links.map((link) => link.getAttribute("href")))].sort(),
      ),
  ).toEqual(caseStudySlugs.map((slug) => `/projects/${slug}`).sort());
  await page.getByRole("link", { name: "View work", exact: true }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(
    page.locator("#contact a[href='mailto:nimamoradirad@gmail.com']"),
  ).toBeVisible();
  await expect(page.locator("#top a[download]")).toHaveAttribute(
    "href",
    "/nima-moradirad-resume.pdf",
  );
});

test("supports menu navigation and independent persistent theme selection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  // On a phone the theme switch lives in the menu sheet.
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("link", { name: "Contact", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#contact$/);
});

test("serves every case study with real media and status-specific links", async ({
  page,
}) => {
  for (const slug of caseStudySlugs) {
    const response = await page.goto(`/projects/${slug}`);
    expect(response?.status(), slug).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The cover reserves its space and actually loads.
    const cover = page.locator("main figure img").first();
    await expect(cover).toHaveAttribute("width", /^\d+$/);
    await expect(cover).toHaveAttribute("height", /^\d+$/);
    expect(
      await cover.evaluate(
        (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
      ),
      `${slug} cover must load`,
    ).toBe(true);
  }

  await page.goto("/projects/hesabo");
  const company = page.getByRole("link", { name: /^Company site/ });
  await expect(company).toHaveAttribute("href", "https://hesabo.com/");
  await expect(company).toHaveAttribute("target", "_blank");
  await expect(company).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator(externalInMain)).toHaveCount(3);

  await page.goto("/projects/robook");
  await expect(page.locator("main figure img")).toHaveCount(3);
  await expect(page.locator(externalInMain)).toHaveCount(3);

  // Confidential, internal and pre-release work links nowhere outside.
  for (const [slug, chip] of [
    ["boof", "Confidential"],
    ["telsi-erp", "Internal platform"],
    ["telsi-app", "Pre-release"],
  ]) {
    await page.goto(`/projects/${slug}`);
    await expect(
      page.locator("main [data-badge]").getByText(chip, { exact: true }),
    ).toBeVisible();
    await expect(page.locator(externalInMain)).toHaveCount(0);
    await expect(page.locator("main [role='alert']")).toHaveCount(0);
  }

  // The withdrawn shop destination is gone; the MVP note stays.
  await page.goto("/projects/3d-online-shop");
  await expect(page.locator(externalInMain)).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Live demo/ })).toHaveCount(0);
  await expect(page.locator("main [data-badge]")).toContainText("MVP");
});

test("answers removed project routes as not found", async ({ page }) => {
  for (const slug of ["xo-arena", "emerald-case", "tarabari-nima"]) {
    for (const prefix of ["", "/fa", "/de"]) {
      const response = await page.goto(`${prefix}/projects/${slug}`);
      const noindex = await page
        .locator("meta[name='robots'][content*='noindex']")
        .count();
      expect(
        response?.status() === 404 || noindex > 0,
        `${prefix}/projects/${slug} must be gone`,
      ).toBe(true);
      await expect(page.locator("main figure")).toHaveCount(0);
    }
  }
});

test("keeps a readable static page when optional scripts are unavailable", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("#work h3")).toHaveCount(10);
  await expect(page.locator("#experience article")).toHaveCount(6);
  await expect(page.locator("#ai-engineering ol > li")).toHaveCount(4);
  await expect(page.locator("#contact a[href^='mailto:']")).toBeVisible();
  await context.close();
});

test("passes automated accessibility checks in both themes", async ({
  page,
}) => {
  await page.goto("/");
  for (const theme of ["dark", "light"]) {
    if (theme === "light")
      await page.getByRole("button", { name: "Switch to light theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    // Audit the selected theme after the controls' brief feedback transitions.
    await page.evaluate(async () => {
      await Promise.all(
        document
          .getAnimations()
          .map((animation) => animation.finished.catch(() => {})),
      );
    });
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  }
});
