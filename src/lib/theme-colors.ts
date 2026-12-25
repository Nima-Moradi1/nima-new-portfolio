/**
 * Page background of each theme, mirrored from `--ink` in globals.css. This
 * module has no imports because the theme provider (a client island) reads it.
 */
export const themeColors = { dark: "#090b0a", light: "#f2f4ef" } as const;

export type SiteTheme = keyof typeof themeColors;

/** What a first visit renders, in either OS colour scheme. */
export const defaultTheme: SiteTheme = "dark";
