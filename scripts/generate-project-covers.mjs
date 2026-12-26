// Regenerates the project images in public/assets/projects and the two portrait
// derivatives in public/assets from the sources in scripts/covers/.
//
//   node scripts/generate-project-covers.mjs                 every output
//   node scripts/generate-project-covers.mjs boof robook     only matching outputs
//   node scripts/generate-project-covers.mjs --list          print the output names
//
// Sources:
//   page      an HTML page in scripts/covers/, rendered at 1600x1000 with headless
//             Chromium. Each <img data-capture="file"> is filled from
//             scripts/covers/captures/ and resampled once to the exact box the page
//             gives it (cover fit, anchored to the top), so the browser never scales.
//   capture   a stored 1600x1000 capture, re-encoded as it is.
//   portrait  a crop of public/assets/nima-moradirad.jpg.
//
// Chromium: the Playwright revision of this repository is used when it is installed.
// Otherwise set CHROMIUM_PATH, or the newest build in the Playwright cache is used.
// sharp is the copy Next.js already depends on, so no dependency is added.
import { existsSync, readdirSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const COVERS_DIR = join(ROOT, "scripts", "covers");
const CAPTURES_DIR = join(COVERS_DIR, "captures");
const PROJECTS_DIR = join(ROOT, "public", "assets", "projects");
const PORTRAIT_SOURCE = join(ROOT, "public", "assets", "nima-moradirad.jpg");

const WIDTH = 1600;
const HEIGHT = 1000;
const COVER_MAX_BYTES = 120 * 1024;
const QUALITY_START = 84;
const QUALITY_FLOOR = 56;

/** @type {{ name: string, page?: string, capture?: string, lossless?: boolean }[]} */
const covers = [
  { name: "hesabo/cover", page: "hesabo-cover.html" },
  { name: "robook/cover", page: "robook-cover.html" },
  { name: "robook/app", page: "robook-app.html" },
  { name: "robook/mobile", page: "robook-mobile.html" },
  { name: "zino/cover", capture: "zino-home-desktop.webp" },
  { name: "zino/studio", capture: "zino-3d-desktop.webp" },
  { name: "zino/mobile", page: "zino-mobile.html" },
  { name: "pts-guard/cover", capture: "pts-home-fa-dark-desktop.webp" },
  {
    name: "pts-guard/catalogue",
    capture: "pts-search-palette-en-desktop.webp",
  },
  { name: "pts-guard/mobile", page: "pts-guard-mobile.html" },
  { name: "boof/cover", page: "boof.html", lossless: true },
  { name: "telsi-erp/cover", page: "telsi-erp.html", lossless: true },
  { name: "telsi-app/cover", page: "telsi-app.html", lossless: true },
  { name: "lingo-learn/cover", capture: "lingo-learn-home-desktop.webp" },
  { name: "moradi-gallery/cover", page: "moradi-gallery-cover.html" },
];

/** Square crops of the 640x640 portrait. The avatar is framed on the face. */
const portraits = [
  {
    name: "nima-moradirad-avatar",
    size: 192,
    maxBytes: 8 * 1024,
    crop: { left: 200, top: 40, width: 440, height: 440 },
  },
  { name: "nima-moradirad-portrait", size: 640, maxBytes: 40 * 1024 },
];

/** Encodes to WebP at the highest setting that fits the byte budget. */
async function encodeWithinBudget(image, maxBytes, { lossless = false } = {}) {
  if (lossless) {
    const buffer = await image
      .clone()
      .webp({ lossless: true, effort: 6 })
      .toBuffer();
    if (buffer.length <= maxBytes) return { buffer, setting: "lossless" };
  }
  for (let quality = QUALITY_START; quality >= QUALITY_FLOOR; quality -= 2) {
    const buffer = await image
      .clone()
      .webp({ quality, effort: 6, smartSubsample: true })
      .toBuffer();
    if (buffer.length <= maxBytes) return { buffer, setting: `q${quality}` };
  }
  throw new Error(
    `Cannot reach ${maxBytes} bytes above quality ${QUALITY_FLOOR}. Simplify the source instead of lowering the floor.`,
  );
}

function newestInstalledChromium() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    join(homedir(), "Library", "Caches", "ms-playwright"),
    join(homedir(), ".cache", "ms-playwright"),
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "ms-playwright"),
  ].filter((root) => root && existsSync(root));
  const executables = new Set([
    "chrome-headless-shell",
    "chrome-headless-shell.exe",
    "headless_shell",
    "Google Chrome for Testing",
    "Chromium",
    "chrome",
    "chrome.exe",
  ]);
  const find = (directory, depth) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isFile() && executables.has(entry.name)) return path;
      if (entry.isDirectory() && depth > 0) {
        const found = find(path, depth - 1);
        if (found) return found;
      }
    }
    return undefined;
  };
  for (const root of roots) {
    const builds = readdirSync(root)
      .map((name) => /^chromium(?:_headless_shell)?-(\d+)$/.exec(name))
      .filter(Boolean)
      .sort((a, b) => Number(b[1]) - Number(a[1]));
    for (const [name] of builds) {
      const found = find(join(root, name), 5);
      if (found) return found;
    }
  }
  return undefined;
}

async function launchChromium() {
  if (process.env.CHROMIUM_PATH) {
    return chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  }
  try {
    return await chromium.launch();
  } catch (error) {
    const executablePath = newestInstalledChromium();
    if (!executablePath) throw error;
    return chromium.launch({ executablePath });
  }
}

/** Replaces every <img data-capture> with pixels resampled for its exact box. */
async function fillCaptures(page) {
  for (const image of await page.locator("img[data-capture]").all()) {
    const { file, x, y, width, height } = await image.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return {
        file: element.dataset.capture,
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
      };
    });
    if (![x, y, width, height].every(Number.isInteger)) {
      throw new Error(
        `${file}: laid out at ${x},${y} ${width}x${height}. Keep it on whole pixels.`,
      );
    }
    const pixels = await sharp(join(CAPTURES_DIR, file))
      .resize(width, height, {
        fit: "cover",
        position: "top",
        kernel: "lanczos3",
      })
      .png()
      .toBuffer();
    await image.evaluate(
      (element, source) => {
        element.src = source;
        return element.decode();
      },
      `data:image/png;base64,${pixels.toString("base64")}`,
    );
  }
}

async function renderPage(browser, file) {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
  });
  try {
    // A cover must never depend on the network.
    await page.route("**/*", (route) =>
      /^(file|data):/.test(route.request().url())
        ? route.continue()
        : route.abort(),
    );
    await page.goto(pathToFileURL(join(COVERS_DIR, file)).href);
    await fillCaptures(page);
    const failedFonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((font) => font.status === "error")
        .map((font) => font.family);
    });
    if (failedFonts.length > 0) {
      throw new Error(`${file}: fonts failed to load: ${failedFonts.join()}`);
    }
    return await page.screenshot({ type: "png" });
  } finally {
    await page.close();
  }
}

async function write(path, { buffer, setting }) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, buffer);
  const { width, height } = await sharp(buffer).metadata();
  console.log(
    `${path.slice(ROOT.length + 1).padEnd(52)} ${width}x${height} ${String(buffer.length).padStart(7)} B  ${setting}`,
  );
}

const args = process.argv.slice(2);
const names = [...covers, ...portraits].map((output) => output.name);
if (args.includes("--list")) {
  console.log(names.join("\n"));
  process.exit(0);
}
// "robook" selects robook/*, "robook/app" selects one file, "avatar" works too.
const matches = (name, arg) =>
  name === arg || name.startsWith(`${arg}/`) || name.endsWith(`-${arg}`);
const unknown = args.filter((arg) => !names.some((name) => matches(name, arg)));
if (unknown.length > 0) {
  throw new Error(`Unknown output: ${unknown.join(", ")}. Try --list.`);
}
const wanted = (name) =>
  args.length === 0 || args.some((arg) => matches(name, arg));

const selectedCovers = covers.filter((cover) => wanted(cover.name));
const browser = selectedCovers.some((cover) => cover.page)
  ? await launchChromium()
  : undefined;
try {
  for (const cover of selectedCovers) {
    const source = cover.page
      ? await renderPage(browser, cover.page)
      : join(CAPTURES_DIR, cover.capture);
    const image = sharp(source);
    const { width, height } = await image.metadata();
    if (width !== WIDTH || height !== HEIGHT) {
      throw new Error(`${cover.name}: source is ${width}x${height}.`);
    }
    await write(
      join(PROJECTS_DIR, `${cover.name}.webp`),
      await encodeWithinBudget(image.removeAlpha(), COVER_MAX_BYTES, cover),
    );
  }
} finally {
  await browser?.close();
}

for (const portrait of portraits.filter(({ name }) => wanted(name))) {
  let image = sharp(PORTRAIT_SOURCE);
  if (portrait.crop) image = image.extract(portrait.crop);
  image = image.resize(portrait.size, portrait.size, { kernel: "lanczos3" });
  await write(
    join(ROOT, "public", "assets", `${portrait.name}.webp`),
    await encodeWithinBudget(image, portrait.maxBytes),
  );
}
