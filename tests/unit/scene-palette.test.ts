import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  COLOR_KEYS,
  PALETTES,
  SCALAR_KEYS,
  THEME_TWEEN_MS,
  TOKENS,
  createPaletteMix,
  easeTheme,
  hexToLinear,
  mixPalette,
  stepThemeProgress,
  themeDarkness,
} from "@/components/three/scene/palette";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

function cssBlock(selector: string) {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf("}", start));
}

function cssToken(block: string, name: string) {
  return new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block)?.[1];
}

const kebab = (key: string) =>
  key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

// Syntax colours of the code on the monitor (and one desk toy) are scene-only:
// the site's interface keeps a single accent, so these have no CSS token.
const SCENE_ONLY = new Set(["coral", "warning"]);

describe("scene palette", () => {
  it("mirrors the design tokens in globals.css for both themes", () => {
    const blocks = {
      dark: cssBlock(":root"),
      light: cssBlock('[data-theme="light"]'),
    };
    for (const theme of ["dark", "light"] as const) {
      for (const [key, value] of Object.entries(TOKENS[theme])) {
        if (SCENE_ONLY.has(key)) continue;
        expect(cssToken(blocks[theme], kebab(key)), `${theme} --${kebab(key)}`).toBe(
          value,
        );
      }
    }
  });

  it("defines the same colours and scalars for both themes", () => {
    expect(Object.keys(PALETTES.dark.colors).sort()).toEqual([...COLOR_KEYS].sort());
    expect(Object.keys(PALETTES.dark.scalars).sort()).toEqual(
      [...SCALAR_KEYS].sort(),
    );
    for (const theme of ["dark", "light"] as const) {
      for (const key of COLOR_KEYS) {
        expect(PALETTES[theme].colors[key]).toMatch(/^#[0-9a-f]{6}$/i);
      }
      for (const key of SCALAR_KEYS) {
        expect(Number.isFinite(PALETTES[theme].scalars[key])).toBe(true);
      }
    }
  });

  it("turns the lamp on only in the dark theme", () => {
    expect(PALETTES.dark.scalars.lampLevel).toBe(1);
    expect(PALETTES.light.scalars.lampLevel).toBe(0);
    expect(PALETTES.light.scalars.windowLightIntensity).toBeGreaterThan(
      PALETTES.dark.scalars.windowLightIntensity,
    );
    expect(themeDarkness("dark")).toBe(1);
    expect(themeDarkness("light")).toBe(0);
  });

  it("parses hex colours into linear space", () => {
    expect(hexToLinear("#000000")).toEqual({ r: 0, g: 0, b: 0 });
    expect(hexToLinear("#ffffff")).toEqual({ r: 1, g: 1, b: 1 });
    expect(hexToLinear("#808080").r).toBeCloseTo(0.2159, 3);
    expect(() => hexToLinear("red")).toThrow();
  });

  it("mixes to the exact palettes at both ends and in between", () => {
    const mix = createPaletteMix("light");
    for (const key of SCALAR_KEYS) {
      expect(mix.scalars[key]).toBe(PALETTES.light.scalars[key]);
    }
    mixPalette(mix, 1);
    for (const key of COLOR_KEYS) {
      const expected = hexToLinear(PALETTES.dark.colors[key]);
      expect(mix.colors[key].r).toBeCloseTo(expected.r, 12);
      expect(mix.colors[key].g).toBeCloseTo(expected.g, 12);
      expect(mix.colors[key].b).toBeCloseTo(expected.b, 12);
    }
    mixPalette(mix, 0.5);
    expect(mix.darkness).toBe(0.5);
    expect(mix.scalars.lampLevel).toBeCloseTo(0.5, 6);
    // Out-of-range input clamps instead of extrapolating.
    expect(mixPalette(mix, 4).darkness).toBe(1);
    expect(mixPalette(mix, -4).darkness).toBe(0);
  });

  it("reuses the colour objects so mixing allocates nothing", () => {
    const mix = createPaletteMix("dark");
    const before = COLOR_KEYS.map((key) => mix.colors[key]);
    mixPalette(mix, 0.3);
    COLOR_KEYS.forEach((key, index) => expect(mix.colors[key]).toBe(before[index]));
  });

  it("finishes the theme tween in about 400 ms", () => {
    expect(THEME_TWEEN_MS).toBe(400);
    let progress = 0;
    let elapsed = 0;
    while (progress < 1 && elapsed < 2000) {
      progress = stepThemeProgress(progress, 1, 16);
      elapsed += 16;
    }
    expect(elapsed).toBeGreaterThanOrEqual(400);
    expect(elapsed).toBeLessThanOrEqual(416);
    expect(stepThemeProgress(1, 0, 1000)).toBe(0);
    expect(stepThemeProgress(0.5, 1, -20)).toBe(0.5);
    expect(stepThemeProgress(0.2, 1, 16, 0)).toBe(1);
  });

  it("eases the tween monotonically between 0 and 1", () => {
    expect(easeTheme(0)).toBe(0);
    expect(easeTheme(1)).toBe(1);
    let previous = 0;
    for (let step = 1; step <= 20; step += 1) {
      const value = easeTheme(step / 20);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });
});
