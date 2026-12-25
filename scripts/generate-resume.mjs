// Rebuilds the public résumé from its source in scripts/resume/ (HTML + CSS,
// printed to PDF by headless Chromium) and refreshes the preview image that the
// résumé dialog and the 3D desk scene show.
//
//   node scripts/generate-resume.mjs
//
// Needs Playwright's Chromium (npx playwright install chromium) plus the
// command-line tools pdftoppm (poppler) and cwebp (webp), e.g. from Homebrew.
// Never edit public/nima-moradirad-resume.pdf by hand: edit
// scripts/resume/resume.html and run this script. The build fails when a page
// overflows, so a change can never silently drop a line.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pdf = join(root, "public/nima-moradirad-resume.pdf");
const preview = join(root, "public/assets/nima-moradirad-resume-preview.webp");
const run = (command, args, env = {}) =>
  execFileSync(command, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
const build = join(root, "scripts/resume/build.mjs");

run(process.execPath, [build, pdf]);

// Page 1 at 108 dpi is 893 x 1263 px, the size the dialog and the scene expect.
// The preview is rendered from a second print without the phone number: the
// number belongs in the downloadable PDF only, never in an image on the site.
const scratch = mkdtempSync(join(tmpdir(), "resume-preview-"));
try {
  const page = join(scratch, "page");
  const withoutPhone = join(scratch, "preview.pdf");
  run(process.execPath, [build, withoutPhone], { RESUME_PREVIEW: "1" });
  run("pdftoppm", ["-f", "1", "-l", "1", "-r", "108", "-png", "-singlefile", withoutPhone, page]);
  run("cwebp", ["-quiet", "-q", "82", "-m", "6", `${page}.png`, "-o", preview]);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

const kb = (file) => `${(statSync(file).size / 1024).toFixed(1)} KB`;
console.log(`résumé  ${kb(pdf)}\npreview ${kb(preview)}`);
