import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

type Identity = { name: string; role: string };

function identity(locale: string): Identity {
  const catalog = JSON.parse(
    readFileSync(
      join(process.cwd(), "src/messages", locale, "portfolio.json"),
      "utf8",
    ),
  ) as { identity: Identity };
  return catalog.identity;
}

test("localizes the role in the Persian heading", () => {
  // Fails while fa/portfolio.json is an untranslated copy of English.
  expect(identity("fa").role).toMatch(/[\u0600-\u06ff]/u);
});

for (const [locale, path, dir] of [
  ["en", "/", "ltr"],
  ["fa", "/fa", "rtl"],
  ["de", "/de", "ltr"],
] as const) {
  // One H1 per locale: the name, then the localized role.
  const { name, role } = identity(locale);
  const title = `${name} ${role}`;
  test(`${locale} preserves language, direction, case-study paths and mobile reflow`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    const prefix = locale === "en" ? "" : `/${locale}`;
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    for (const slug of ["hesabo", "boof", "3d-online-shop"]) {
      await expect(
        page.locator(`#work a[href='${prefix}/projects/${slug}']`),
      ).toHaveCount(1);
    }
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(1);
    }
    await page.goto(`${prefix}/projects/3d-online-shop`);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute(
      "href",
      `https://nimamoradirad.com${prefix}/projects/3d-online-shop`,
    );
  });
}
