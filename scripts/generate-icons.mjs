// Draws every raster icon from the brand mark in public/favicon.svg, so the
// favicon, the touch icon and the manifest icons can never drift apart.
//
//   node scripts/generate-icons.mjs           write the icons
//   node scripts/generate-icons.mjs --check   fail when one is missing
//
// Output (all in public/):
//   favicon.ico                    16, 32 and 48 px (PNG entries)
//   icons/icon-192.png             rounded tile, manifest "any"
//   icons/icon-512.png             rounded tile, manifest "any"
//   icons/icon-maskable-512.png    full bleed, mark inside the 80% safe zone
//   icons/apple-touch-icon.png     180 px, full bleed (iOS rounds it itself)
//
// sharp is the copy Next.js already depends on, so no dependency is added.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");

const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const source = readFileSync(join(PUBLIC_DIR, "favicon.svg"), "utf8");

// The mark and its two colours are read from the SVG, never repeated here.
const markPath = source.match(/<path[^>]*\sd="([^"]+)"/)?.[1];
const background = source.match(/<rect[^>]*fill="([^"]+)"/)?.[1];
const foreground = source.match(/<path[^>]*fill="([^"]+)"/)?.[1];
if (!markPath || !background || !foreground) {
  throw new Error("public/favicon.svg no longer has the expected rect and path");
}

/** The mark on a square, full-bleed tile. `scale` shrinks it around the centre. */
function fullBleed(scale) {
  const offset = (64 * (1 - scale)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="${background}" />
  <path transform="translate(${offset} ${offset}) scale(${scale})" d="${markPath}" fill="${foreground}" />
</svg>`;
}

const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: 72 * (size / 64) * 4 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();

/** An .ico container whose entries are PNG files (supported since Vista). */
function ico(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = 6 + 16 * entries.length;
  const directory = entries.map(({ size, data }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    return entry;
  });
  return Buffer.concat([header, ...directory, ...entries.map((e) => e.data)]);
}

const outputs = [
  {
    file: "favicon.ico",
    build: async () =>
      ico(
        await Promise.all(
          [16, 32, 48].map(async (size) => ({
            size,
            data: await png(source, size),
          })),
        ),
      ),
  },
  { file: "icons/icon-192.png", build: () => png(source, 192) },
  { file: "icons/icon-512.png", build: () => png(source, 512) },
  // Maskable icons may be cropped to a circle: keep the mark in the centre.
  { file: "icons/icon-maskable-512.png", build: () => png(fullBleed(0.72), 512) },
  { file: "icons/apple-touch-icon.png", build: () => png(fullBleed(0.9), 180) },
];

if (process.argv.includes("--check")) {
  const missing = outputs.filter(({ file }) => !existsSync(join(PUBLIC_DIR, file)));
  for (const { file } of missing) console.error(`Missing public/${file}`);
  process.exit(missing.length ? 1 : 0);
}

mkdirSync(join(PUBLIC_DIR, "icons"), { recursive: true });
for (const { file, build } of outputs) {
  const data = await build();
  writeFileSync(join(PUBLIC_DIR, file), data);
  console.log(`public/${file}  ${(data.length / 1024).toFixed(1)} kB`);
}
