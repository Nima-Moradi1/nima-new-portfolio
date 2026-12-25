#!/usr/bin/env node
/**
 * Capture the hero stills from the real 3D scene.
 *
 * The stills are what every visitor sees before pressing "Explore 3D" and
 * what stays on screen when WebGL is unavailable, so they must be the scene
 * itself: same camera, same square frame, one per theme. This script opens
 * the page in the installed Playwright Chromium, starts the scene with
 * reduced motion (finished code, resting hands, no parallax), screenshots
 * the canvas and encodes it as WebP inside the browser, so no image library
 * is needed.
 *
 *   pnpm exec next dev -p 3111          # the dev server must be running
 *   node scripts/capture-scene-stills.mjs --port 3111
 *
 * Options:
 *   --port <n>     dev server port (default 3000)
 *   --size <px>    edge of the square still (default 960)
 *   --budget <n>   maximum bytes per still (default 60000)
 *   --tier <t>     quality tier to render with (default high; dev server only)
 *
 * Environment:
 *   SCENE_CHROMIUM  path to a Chromium binary. Defaults to the newest one in
 *                   the Playwright cache. Point it at a GPU-backed Chrome for
 *                   the crispest result; the default renders with SwiftShader.
 *
 * Writes public/assets/hero/desk-still.webp (dark), desk-still-light.webp and
 * src/components/three/stills.ts (the blur placeholders).
 */

import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const port = Number(option("port", "3000"));
const size = Number(option("size", "960"));
const budget = Number(option("budget", "60000"));
const tier = option("tier", "high");

const STILLS = [
  { theme: "dark", file: "public/assets/hero/desk-still.webp", name: "dark" },
  { theme: "light", file: "public/assets/hero/desk-still-light.webp", name: "light" },
];

function findChromium() {
  if (process.env.SCENE_CHROMIUM) return process.env.SCENE_CHROMIUM;
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  const linuxCache = join(homedir(), ".cache/ms-playwright");
  for (const directory of [cache, linuxCache]) {
    if (!existsSync(directory)) continue;
    const builds = readdirSync(directory)
      .filter((entry) => /^chromium-\d+$/.test(entry))
      .sort()
      .reverse();
    for (const build of builds) {
      for (const binary of [
        "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
        "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
        "chrome-linux/chrome",
      ]) {
        const path = join(directory, build, binary);
        if (existsSync(path)) return path;
      }
    }
  }
  // Let Playwright use its own default and report a clear error if missing.
  return undefined;
}

/** Runs in the page: PNG bytes in, WebP still and blur placeholder out. */
async function encode({ png, edge, maxBytes }) {
  const bytes = Uint8Array.from(atob(png), (char) => char.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const draw = (pixels) => {
    const canvas = document.createElement("canvas");
    canvas.width = pixels;
    canvas.height = pixels;
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, pixels, pixels);
    return canvas;
  };
  const toBase64 = async (blob) => {
    const buffer = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (const byte of buffer) binary += String.fromCharCode(byte);
    return btoa(binary);
  };
  const full = draw(edge);
  let quality = 0.9;
  let blob = null;
  // Step the quality down until the still fits the byte budget.
  while (quality >= 0.4) {
    blob = await new Promise((done) => full.toBlob(done, "image/webp", quality));
    if (blob.size <= maxBytes) break;
    quality -= 0.04;
  }
  return {
    webp: await toBase64(blob),
    bytes: blob.size,
    quality: Number(quality.toFixed(2)),
    blur: draw(16).toDataURL("image/webp", 0.6),
  };
}

async function capture(browser, still) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  await context.addInitScript(
    ([theme, wantedTier]) => {
      localStorage.setItem("nima-portfolio-theme", theme);
      window.__STUDIO_TIER__ = wantedTier;
    },
    [still.theme, tier],
  );
  const page = await context.newPage();
  // "localhost", not 127.0.0.1: the dev server only serves its own origin.
  await page.goto(`http://localhost:${port}/`, { waitUntil: "load" });
  await page.locator('button[aria-controls="hero-workstation"]').click();
  await page.waitForFunction(
    () =>
      document.querySelector("#hero-workstation")?.getAttribute("data-live") ===
      "true",
    undefined,
    { timeout: 120_000 },
  );
  // Square corners and no controls: the still is cropped by CSS, not baked.
  await page.addStyleTag({
    content: `
      #hero-workstation { border: 0 !important; border-radius: 0 !important; }
      #hero-workstation [role="group"] { visibility: hidden !important; }
      nextjs-portal { display: none !important; }
    `,
  });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(900);
  const png = await page.locator("#hero-workstation canvas").screenshot({ type: "png" });
  const result = await page.evaluate(encode, {
    png: png.toString("base64"),
    edge: size,
    maxBytes: budget,
  });
  await context.close();
  if (result.bytes > budget) {
    throw new Error(`${still.file} is ${result.bytes} bytes; the budget is ${budget}`);
  }
  writeFileSync(resolve(root, still.file), Buffer.from(result.webp, "base64"));
  console.log(
    `${still.file}: ${size}x${size}, ${result.bytes} bytes, quality ${result.quality}`,
  );
  return result.blur;
}

const browser = await chromium.launch({
  executablePath: findChromium(),
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

try {
  const blur = {};
  for (const still of STILLS) blur[still.name] = await capture(browser, still);
  const source = `/**
 * The hero stills and their blur placeholders.
 *
 * GENERATED by scripts/capture-scene-stills.mjs from the real scene. Do not
 * edit by hand: run the script again after the scene changes.
 */

export type HeroStill = {
  readonly src: string;
  /** A 16 px preview, inlined so the frame is never empty while loading. */
  readonly blurDataURL: string;
};

/** Edge of the square stills in pixels. */
export const HERO_STILL_SIZE = ${size};

export const HERO_STILLS: Readonly<Record<"dark" | "light", HeroStill>> = {
  dark: {
    src: "/assets/hero/desk-still.webp",
    blurDataURL:
      "${blur.dark}",
  },
  light: {
    src: "/assets/hero/desk-still-light.webp",
    blurDataURL:
      "${blur.light}",
  },
};
`;
  writeFileSync(resolve(root, "src/components/three/stills.ts"), source);
  console.log("src/components/three/stills.ts: blur placeholders written");
} finally {
  await browser.close();
}
