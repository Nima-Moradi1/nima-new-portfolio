import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * The hard contract of the interactive 3D studio.
 *
 * Tests that click real 3D objects need the development handle
 * (`window.__studio`, stripped from production builds) to find them on
 * screen; they skip themselves when it is absent. Everything else runs
 * against any build.
 */

type Projection = { x: number; y: number; visible: boolean };
/** The part of the development handle these tests use. */
type StudioWindow = {
  __studio?: { project: (name: string) => Projection };
  /** three.js registers its revision here as soon as it is evaluated. */
  __THREE__?: string;
};

const viewport = (page: Page) => page.locator("#hero-workstation");
const toggle = (page: Page) =>
  page.locator('button[aria-controls="hero-workstation"]');
const theme = (page: Page) =>
  page.evaluate(() => document.documentElement.dataset.theme ?? "dark");

async function openStudio(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore 3D", exact: true }).click();
  await expect(viewport(page)).toHaveAttribute("data-live", "true", {
    timeout: 60_000,
  });
  await expect(viewport(page)).toHaveAttribute("aria-busy", "false");
}

/** Client coordinates of a named scene object, or null without the handle. */
async function anchor(page: Page, name: string) {
  return page.evaluate((anchorName) => {
    const point = (window as unknown as StudioWindow).__studio?.project(anchorName);
    return point && point.visible ? { x: point.x, y: point.y } : null;
  }, name);
}

test("downloads no 3D code before Explore, then mounts exactly one canvas", async ({
  page,
}) => {
  let scripts = 0;
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts += 1;
  });
  const threeLoaded = () =>
    page.evaluate(() => (window as unknown as StudioWindow).__THREE__ !== undefined);

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  await expect(viewport(page)).toHaveAttribute("data-exploring", "false");
  expect(await threeLoaded()).toBe(false);

  const scriptsBefore = scripts;
  await toggle(page).click();
  await expect(toggle(page)).toHaveText("Close 3D");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await expect(viewport(page)).toHaveAttribute("data-exploring", "true");
  await expect(viewport(page)).toHaveAttribute("data-live", "true", {
    timeout: 60_000,
  });
  await expect(page.locator("canvas")).toHaveCount(1);
  // The picture is decorative: its DOM buttons carry the semantics.
  await expect(
    page.locator('[aria-hidden="true"] canvas, canvas[aria-hidden="true"]'),
  ).toHaveCount(1);
  // The renderer arrived in chunks requested only after the press.
  expect(scripts).toBeGreaterThan(scriptsBefore);
  expect(await threeLoaded()).toBe(true);

  await toggle(page).click();
  await expect(toggle(page)).toHaveText("Explore 3D");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(viewport(page)).toHaveAttribute("data-live", "false");
});

test("does not move the layout when the scene becomes ready", async ({ page }) => {
  await page.goto("/");
  const frame = async () => ({
    panel: await viewport(page).boundingBox(),
    button: await toggle(page).boundingBox(),
    height: await page.evaluate(() => document.documentElement.scrollHeight),
  });
  await toggle(page).scrollIntoViewIfNeeded();
  const before = await frame();
  await toggle(page).click();
  await expect(viewport(page)).toHaveAttribute("data-live", "true", {
    timeout: 60_000,
  });
  expect(await frame()).toEqual(before);
});

test("offers keyboard-operable buttons for the lamp and the résumé", async ({
  page,
}) => {
  await openStudio(page);
  const controls = page.getByRole("group", { name: "3D scene controls" });
  await expect(controls.getByRole("button")).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Rotate left", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rotate right", exact: true })).toBeVisible();

  const lamp = page.getByRole("button", { name: "Desk lamp", exact: true });
  const initial = await theme(page);
  await expect(lamp).toHaveAttribute("aria-pressed", String(initial === "dark"));
  await lamp.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => theme(page)).not.toBe(initial);
  await expect(lamp).toHaveAttribute("aria-pressed", String(initial !== "dark"));
  await page.keyboard.press("Space");
  await expect.poll(() => theme(page)).toBe(initial);

  const resume = page.getByRole("button", { name: "Open résumé", exact: true });
  await resume.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  // The scene survives the dialog and the theme switches.
  await expect(page.locator("canvas")).toHaveCount(1);
});

test("clicking the lamp toggles the theme, dragging from it does not", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "Pointer clicks are exercised in the desktop project");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStudio(page);
  const lamp = await anchor(page, "lamp");
  test.skip(lamp === null, "Needs the development handle (dev server only)");
  const initial = await theme(page);

  // A drag that starts on the lamp orbits the room and leaves the theme.
  await page.mouse.move(lamp!.x, lamp!.y);
  await page.mouse.down();
  await page.mouse.move(lamp!.x + 90, lamp!.y + 4, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(await theme(page)).toBe(initial);

  // The camera moved, so find the lamp again before clicking it.
  const moved = await anchor(page, "lamp");
  expect(moved).not.toBeNull();
  expect(Math.abs(moved!.x - lamp!.x)).toBeGreaterThan(4);
  await page.mouse.click(moved!.x, moved!.y);
  await expect.poll(() => theme(page)).not.toBe(initial);
  await page.mouse.click(moved!.x, moved!.y);
  await expect.poll(() => theme(page)).toBe(initial);
});

test("clicking the résumé sheet opens the résumé dialog", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "Pointer clicks are exercised in the desktop project");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStudio(page);
  const sheet = await anchor(page, "resume");
  test.skip(sheet === null, "Needs the development handle (dev server only)");
  await page.mouse.click(sheet!.x, sheet!.y);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("heading").first()).toBeVisible();
});

test("lets a vertical swipe on the scene scroll the page", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Touch scrolling is exercised in the mobile project");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStudio(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  const box = (await page.locator("canvas").boundingBox())!;
  const x = box.x + box.width / 2;
  const startY = Math.min(box.y + box.height * 0.7, page.viewportSize()!.height - 40);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y: startY }],
  });
  for (let step = 1; step <= 10; step += 1) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: startY - step * 22 }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(40);
});

test("never overflows horizontally from 320 to 1440 px", async ({ page, isMobile }) => {
  test.skip(isMobile, "Viewport sweep runs once, in the desktop project");
  await openStudio(page);
  for (const width of [320, 360, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator("canvas")).toHaveCount(1);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
    const panel = (await viewport(page).boundingBox())!;
    expect(Math.abs(panel.width - panel.height)).toBeLessThanOrEqual(1);
    // Every scene control stays inside the panel.
    for (const button of await page
      .getByRole("group", { name: "3D scene controls" })
      .getByRole("button")
      .all()) {
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(panel.x);
      expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  }
});

test("has no accessibility violations with the scene open, in both themes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStudio(page);
  for (let pass = 0; pass < 2; pass += 1) {
    const result = await new AxeBuilder({ page })
      .include("#top")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations).toEqual([]);
    const current = await theme(page);
    await page.getByRole("button", { name: "Desk lamp", exact: true }).click();
    await expect.poll(() => theme(page)).not.toBe(current);
    await page.waitForTimeout(600);
  }
});

test("shows the matching still per theme and stays readable without JavaScript", async ({
  browser,
}) => {
  for (const colorTheme of ["dark", "light"] as const) {
    const context = await browser.newContext();
    await context.addInitScript((value) => {
      localStorage.setItem("nima-portfolio-theme", value);
    }, colorTheme);
    const page = await context.newPage();
    await page.goto("/");
    const stills = page.locator("#hero-workstation img");
    await expect(stills).toHaveCount(2);
    const shown = colorTheme === "dark" ? stills.first() : stills.last();
    const hidden = colorTheme === "dark" ? stills.last() : stills.first();
    await expect(shown).toBeVisible();
    await expect(hidden).toBeHidden();
    await expect
      .poll(() => shown.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    expect(await shown.getAttribute("src")).toContain(
      colorTheme === "dark" ? "desk-still.webp" : "desk-still-light.webp",
    );
    await context.close();
  }

  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("#hero-workstation picture img")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await context.close();
});

test("logs no errors or warnings from the scene", async ({ page, isMobile }) => {
  test.skip(isMobile, "Console audit runs once, in the desktop project");
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error" && message.type() !== "warning") return;
    const text = message.text();
    // Font preload hints are the app shell's, not the scene's.
    if (/preloaded using link preload|\.woff2/.test(text)) return;
    problems.push(`${message.type()}: ${text}`);
  });
  await openStudio(page);
  await page.getByRole("button", { name: "Rotate right", exact: true }).click();
  await page.getByRole("button", { name: "Rotate left", exact: true }).click();
  await page.getByRole("button", { name: "Desk lamp", exact: true }).click();
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Desk lamp", exact: true }).click();
  await page.waitForTimeout(800);
  await toggle(page).click();
  await expect(page.locator("canvas")).toHaveCount(0);
  await toggle(page).click();
  await expect(viewport(page)).toHaveAttribute("data-live", "true", {
    timeout: 60_000,
  });
  expect(problems).toEqual([]);
});
