import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { AppLocale } from "@/i18n/routing";

/**
 * Preloading IRANYekanX on the Persian pages only.
 *
 * next/font decides preloading per layout file, not per locale: with
 * `preload: true` the English and German pages would download the Persian
 * files too. So the font is declared with `preload: false` and the Persian
 * layout adds its own `<link rel="preload">`. That link needs the address
 * next/font gave the file, which next/font does not expose; it is found by
 * looking in the build output for the file with the same bytes as the source.
 *
 * When nothing matches (another bundler, a changed output layout, a server
 * without the source files) no link is rendered and the font simply loads
 * from the stylesheet, as it does in the other locales.
 */

const SOURCE_DIRECTORY = "src/assets/fonts/iran-yekan";

/** The weights above the fold on a Persian page: body text and headings. */
const PRELOADED_FILES = ["IRANYekanX-Regular.woff2", "IRANYekanX-Bold.woff2"];

/** Where next/font emits font files, production first, then `next dev`. */
const OUTPUT_DIRECTORIES = [".next/static/media", ".next/dev/static/media"];

function findEmittedCopy(source: Buffer): string | undefined {
  for (const directory of OUTPUT_DIRECTORIES) {
    const absolute = join(process.cwd(), directory);
    let names: string[];
    try {
      names = readdirSync(absolute);
    } catch {
      continue;
    }
    const match = names.find((name) => {
      if (!name.endsWith(".woff2")) return false;
      const file = join(absolute, name);
      return (
        statSync(file).size === source.length &&
        readFileSync(file).equals(source)
      );
    });
    if (match) return `/_next/static/media/${match}`;
  }
  return undefined;
}

let persianFontUrls: string[] | undefined;

function findPersianFontUrls(): string[] {
  try {
    return PRELOADED_FILES.flatMap((name) => {
      const source = readFileSync(
        join(process.cwd(), SOURCE_DIRECTORY, name),
      );
      return findEmittedCopy(source) ?? [];
    });
  } catch {
    return [];
  }
}

/** Font files to preload for a locale: the Persian face on `fa`, none elsewhere. */
export function fontPreloadUrls(locale: AppLocale): string[] {
  if (locale !== "fa") return [];
  // An empty result is not cached: in development the files are only
  // emitted once the first page has been compiled.
  if (!persianFontUrls?.length) persianFontUrls = findPersianFontUrls();
  return persianFontUrls;
}
