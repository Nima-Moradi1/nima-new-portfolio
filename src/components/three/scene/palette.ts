/**
 * Colours and light levels of the studio for both site themes.
 *
 * `TOKENS` mirrors the theme tokens in `src/app/globals.css` (a unit test
 * keeps them in sync). `PALETTES` adds what a room needs on top: natural
 * material colours (skin, hair, fabric, wood, metal, plastic), the light rig
 * and the exposure. The lime signal is the only accent.
 *
 * A theme switch never snaps: the runtime tweens a single `darkness` value
 * (0 = light theme, 1 = dark theme) over THEME_TWEEN_MS and `mixPalette`
 * blends every colour and scalar into a preallocated object, so nothing is
 * allocated while the tween runs.
 */

import { clamp01, easeInOutCubic, lerp } from "./math";

export type ThemeName = "light" | "dark";

export const THEME_TWEEN_MS = 400;

/** Site tokens, copied from `:root` and `[data-theme="light"]`. */
export const TOKENS = {
  dark: {
    ink: "#090b0a",
    inkSoft: "#111411",
    surface: "#151915",
    surfaceLift: "#1b201b",
    paper: "#f1f4ec",
    muted: "#9ba399",
    mutedBright: "#c9cec6",
    signal: "#b8ff45",
    signalSoft: "#ddff9f",
    coral: "#ff7e67",
    warning: "#efc785",
  },
  light: {
    ink: "#f2f4ef",
    inkSoft: "#e8ece5",
    surface: "#dce2d8",
    surfaceLift: "#fafbf8",
    paper: "#171a15",
    muted: "#535b50",
    mutedBright: "#33382f",
    signal: "#3b650c",
    signalSoft: "#315b08",
    coral: "#bd4f3e",
    warning: "#805014",
  },
} as const;

/** Materials that look the same in daylight and lamplight. */
const NATURAL = {
  skin: "#c8946f",
  skinShade: "#a87354",
  lip: "#a9685a",
  hair: "#17120f",
  eyeWhite: "#ece7df",
  iris: "#3a2416",
  shirt: "#ebe3d0",
  shirtPrint: "#22201c",
  trousers: "#2a2f38",
  shoe: "#e6e2d9",
  woodLight: "#b88a5a",
  wood: "#8a5c38",
  woodDark: "#4b301d",
  metal: "#b4b8bc",
  metalDark: "#22262a",
  plasticDark: "#17191a",
  plasticLight: "#d8d8d2",
  rubber: "#0f1011",
  fabric: "#3a4046",
  fabricDark: "#1c1f22",
  paperWhite: "#f3f1ea",
  ceramic: "#e9e4d8",
  leaf: "#4f7a3a",
  leafDark: "#2f5229",
  terracotta: "#b9673f",
  lampWarm: "#ffc98a",
} as const;

const dark = TOKENS.dark;
const light = TOKENS.light;

type ThemeColors = {
  /** Clear colour behind the room; equals the panel's CSS background. */
  background: string;
  wall: string;
  wallShade: string;
  floor: string;
  trim: string;
  deskTop: string;
  deskFrame: string;
  deskMat: string;
  rug: string;
  rugAccent: string;
  /** The single accent, from the `--signal` token of each theme. */
  signal: string;
  signalSoft: string;
  /** Sky seen through the window: top and horizon. */
  skyTop: string;
  skyHorizon: string;
  /** Light colours. */
  hemisphereSky: string;
  hemisphereGround: string;
  windowLight: string;
  screenGlow: string;
  /** Editor chrome and syntax colours for the monitor, from the tokens. */
  editorBackground: string;
  editorChrome: string;
  editorText: string;
  editorMuted: string;
  editorKeyword: string;
  editorString: string;
  editorFunction: string;
  editorNumber: string;
  editorCursor: string;
  /** Keycaps follow the theme like a real backlit board in a dark room. */
  keycap: string;
  keyLegend: string;
  keyboardCase: string;
};

export type ColorKey = keyof ThemeColors | keyof typeof NATURAL;

type ThemeScalars = {
  /** Tone-mapping exposure. */
  exposure: number;
  environmentIntensity: number;
  hemisphereIntensity: number;
  /** Sun by day, cool dusk light at night; both enter through the window. */
  windowLightIntensity: number;
  /** Multiplier for the emissive sky plane behind the window. */
  skyIntensity: number;
  /** 0 = lamp off, 1 = lamp fully on. Equals `darkness` at rest. */
  lampLevel: number;
  /** Strength of the monitor's glow on the face and hands. */
  screenGlowIntensity: number;
  /** 0 = no key backlight, 1 = full backlight. */
  keyBacklight: number;
  /** Opacity of the baked contact shadows. */
  contactShadowOpacity: number;
};

export type ScalarKey = keyof ThemeScalars;

export type ScenePalette = {
  colors: Readonly<Record<ColorKey, string>>;
  scalars: Readonly<ThemeScalars>;
};

export const PALETTES: Readonly<Record<ThemeName, ScenePalette>> = {
  light: {
    colors: {
      ...NATURAL,
      background: light.inkSoft,
      wall: "#ece9df",
      wallShade: "#c9c6b9",
      floor: "#a48a6e",
      trim: "#f4f2ea",
      deskTop: "#9a6a42",
      deskFrame: "#25292c",
      deskMat: "#3f4650",
      rug: "#c7c5b6",
      rugAccent: light.signal,
      signal: light.signal,
      signalSoft: light.signalSoft,
      skyTop: "#a9cdf0",
      skyHorizon: "#f3efe2",
      hemisphereSky: "#e6eef5",
      hemisphereGround: "#b6a48c",
      windowLight: "#fff0d9",
      screenGlow: "#dfe9f5",
      editorBackground: light.surfaceLift,
      editorChrome: light.surface,
      editorText: light.paper,
      editorMuted: light.muted,
      editorKeyword: light.signal,
      editorString: light.coral,
      editorFunction: light.signalSoft,
      editorNumber: light.warning,
      editorCursor: light.signal,
      keycap: "#e4e3dc",
      keyLegend: "#2c302b",
      keyboardCase: "#b9bcbe",
    },
    scalars: {
      exposure: 0.9,
      environmentIntensity: 0.8,
      hemisphereIntensity: 2.5,
      windowLightIntensity: 2.6,
      skyIntensity: 2.2,
      lampLevel: 0,
      screenGlowIntensity: 0.25,
      keyBacklight: 0,
      contactShadowOpacity: 0.42,
    },
  },
  dark: {
    colors: {
      ...NATURAL,
      background: dark.inkSoft,
      wall: "#59625a",
      wallShade: "#3d443e",
      floor: "#6b5846",
      trim: "#8a9189",
      deskTop: "#8a5c38",
      deskFrame: "#1b1e20",
      deskMat: "#262b31",
      rug: "#4a524b",
      rugAccent: dark.signal,
      signal: dark.signal,
      signalSoft: dark.signalSoft,
      skyTop: "#0c1524",
      skyHorizon: "#2a3c5c",
      hemisphereSky: "#3a4d6b",
      hemisphereGround: "#241d17",
      windowLight: "#8fb2ff",
      screenGlow: "#bfd6ff",
      editorBackground: dark.surface,
      editorChrome: dark.inkSoft,
      editorText: dark.paper,
      editorMuted: dark.muted,
      editorKeyword: dark.signal,
      editorString: dark.coral,
      editorFunction: dark.signalSoft,
      editorNumber: dark.warning,
      editorCursor: dark.signal,
      keycap: "#1d201f",
      keyLegend: dark.signalSoft,
      keyboardCase: "#33373a",
    },
    scalars: {
      exposure: 1.05,
      environmentIntensity: 0.22,
      hemisphereIntensity: 0.62,
      windowLightIntensity: 0.7,
      skyIntensity: 0.9,
      lampLevel: 1,
      screenGlowIntensity: 1,
      keyBacklight: 1,
      contactShadowOpacity: 0.55,
    },
  },
};

export const COLOR_KEYS = Object.keys(PALETTES.light.colors) as ColorKey[];
export const SCALAR_KEYS = Object.keys(PALETTES.light.scalars) as ScalarKey[];

/** Linear-sRGB components, ready for `THREE.Color.setRGB`. */
export type Rgb = { r: number; g: number; b: number };

export type PaletteMix = {
  /** The eased blend this mix was computed for: 0 = light, 1 = dark. */
  darkness: number;
  colors: Record<ColorKey, Rgb>;
  scalars: Record<ScalarKey, number>;
};

function srgbToLinear(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : Math.pow((channel + 0.055) / 1.055, 2.4);
}

/** Parse "#rrggbb" into linear-sRGB components. */
export function hexToLinear(hex: string, out: Rgb = { r: 0, g: 0, b: 0 }): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Expected a #rrggbb colour, received "${hex}"`);
  const value = parseInt(match[1]!, 16);
  out.r = srgbToLinear(((value >> 16) & 255) / 255);
  out.g = srgbToLinear(((value >> 8) & 255) / 255);
  out.b = srgbToLinear((value & 255) / 255);
  return out;
}

function linearPalette(theme: ThemeName): Record<ColorKey, Rgb> {
  const result = {} as Record<ColorKey, Rgb>;
  for (const key of COLOR_KEYS) {
    result[key] = hexToLinear(PALETTES[theme].colors[key]);
  }
  return result;
}

const LINEAR: Readonly<Record<ThemeName, Record<ColorKey, Rgb>>> = {
  light: linearPalette("light"),
  dark: linearPalette("dark"),
};

/** 0 for the light theme, 1 for the dark theme (lamp on). */
export function themeDarkness(theme: ThemeName): 0 | 1 {
  return theme === "dark" ? 1 : 0;
}

/** Allocate a mix once, already resolved for `theme`. */
export function createPaletteMix(theme: ThemeName = "dark"): PaletteMix {
  const mix: PaletteMix = {
    darkness: 0,
    colors: {} as Record<ColorKey, Rgb>,
    scalars: {} as Record<ScalarKey, number>,
  };
  for (const key of COLOR_KEYS) mix.colors[key] = { r: 0, g: 0, b: 0 };
  return mixPalette(mix, themeDarkness(theme));
}

/**
 * Blend both palettes into `out`. `darkness` is the already eased amount:
 * 0 = light theme, 1 = dark theme. Colours are blended in linear space.
 */
export function mixPalette(out: PaletteMix, darkness: number): PaletteMix {
  const amount = clamp01(darkness);
  out.darkness = amount;
  for (const key of COLOR_KEYS) {
    const from = LINEAR.light[key];
    const to = LINEAR.dark[key];
    const target = out.colors[key];
    target.r = lerp(from.r, to.r, amount);
    target.g = lerp(from.g, to.g, amount);
    target.b = lerp(from.b, to.b, amount);
  }
  for (const key of SCALAR_KEYS) {
    out.scalars[key] = lerp(
      PALETTES.light.scalars[key],
      PALETTES.dark.scalars[key],
      amount,
    );
  }
  return out;
}

/**
 * Advance the linear tween progress (0 = light, 1 = dark) towards the target
 * theme by `deltaMs`. Reaches the target in exactly `durationMs`.
 */
export function stepThemeProgress(
  progress: number,
  target: 0 | 1,
  deltaMs: number,
  durationMs: number = THEME_TWEEN_MS,
): number {
  if (durationMs <= 0) return target;
  const step = Math.max(0, deltaMs) / durationMs;
  return target > progress
    ? Math.min(target, progress + step)
    : Math.max(target, progress - step);
}

/** Ease applied to the linear progress before mixing. */
export function easeTheme(progress: number): number {
  return easeInOutCubic(progress);
}
