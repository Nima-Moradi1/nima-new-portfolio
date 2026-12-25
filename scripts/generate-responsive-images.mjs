// Writes an 800 px wide WebP next to every project cover, so project cards can
// offer a small source through srcset instead of the 1600 px original.
//
//   node scripts/generate-responsive-images.mjs           every project cover
//   node scripts/generate-responsive-images.mjs --check   fail when one is missing
//
// The list of covers comes from the English message catalog (the `image` of each
// project), so a new project gets its variant without touching this script.
// sharp is the copy Next.js already depends on, so no dependency is added.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = join(ROOT, "public");
const CATALOG = join(ROOT, "src", "messages", "en", "portfolio.json");

/** Keep in step with COVER_VARIANT_WIDTH in src/components/sections/cover-image.tsx. */
const VARIANT_WIDTH = 800;
const QUALITY = 78;

/** `/assets/projects/x/cover.webp` becomes `/assets/projects/x/cover-800.webp`. */
function variantPath(source) {
  return source.replace(/\.webp$/, `-${VARIANT_WIDTH}.webp`);
}

function kilobytes(file) {
  return `${(statSync(file).size / 1024).toFixed(1)} kB`;
}

const { projects } = JSON.parse(readFileSync(CATALOG, "utf8"));
const covers = [...new Set(projects.map((project) => project.image))];
const checkOnly = process.argv.includes("--check");
let missing = 0;

for (const cover of covers) {
  const source = join(PUBLIC_DIR, cover);
  const target = join(PUBLIC_DIR, variantPath(cover));
  if (checkOnly) {
    if (!existsSync(target)) {
      missing += 1;
      console.error(`missing ${variantPath(cover)}`);
    }
    continue;
  }
  await sharp(source)
    .resize({ width: VARIANT_WIDTH, withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 6, smartSubsample: true })
    .toFile(target);
  console.log(
    `${variantPath(cover)}  ${kilobytes(target)} (source ${kilobytes(source)})`,
  );
}

if (missing > 0) process.exit(1);
