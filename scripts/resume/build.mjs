// Renders resume.html to an A4 PDF with headless Chromium.
//
// It fails loudly instead of shipping a broken document:
//   - a page that overflows vertically or has no breathing room above the footer
//   - a row that is wider than the content box (the header contact row once did this)
//   - a bullet that wraps to more than two lines
// After printing it adds Author, Subject and Keywords to the PDF's document
// information, which Chromium does not write.
//
// Usage: node scripts/resume/build.mjs [output.pdf]   (default: public/nima-moradirad-resume.pdf)
//   RESUME_PROJECT_ROOT  folder whose node_modules has @playwright/test (default: the repository root)
//   RESUME_CHROMIUM      path of a Chromium binary (default: newest Playwright headless shell)
// Run scripts/generate-resume.mjs instead to refresh the PDF and its preview image together.
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = process.env.RESUME_PROJECT_ROOT ?? resolve(here, "../..");
const require = createRequire(join(projectRoot, "package.json"));
const { chromium } = require("@playwright/test");

const MIN_SPARE_MM = 5;
const MAX_BULLET_LINES = 2;

function findChromium() {
  if (process.env.RESUME_CHROMIUM) return process.env.RESUME_CHROMIUM;
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  if (!existsSync(cache)) return undefined;
  const shells = readdirSync(cache)
    .filter((name) => name.startsWith("chromium_headless_shell-"))
    .sort()
    .reverse();
  for (const shell of shells) {
    const base = join(cache, shell);
    for (const folder of readdirSync(base)) {
      const binary = join(base, folder, "chrome-headless-shell");
      if (existsSync(binary)) return binary;
    }
  }
  return undefined;
}

/** PDF literal string: escape the three characters that have meaning inside ( ). */
const pdfString = (value) => `(${value.replace(/[\\()]/g, (char) => `\\${char}`)})`;

/**
 * Appends an incremental update that replaces the Info dictionary with one that
 * also carries the given entries. The original bytes are left untouched, so the
 * tagged structure and the embedded fonts cannot be damaged.
 */
function addDocumentInfo(file, entries) {
  const bytes = readFileSync(file);
  const text = bytes.toString("latin1");
  const trailerStart = text.lastIndexOf("trailer");
  const xrefStart = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(text);
  if (trailerStart < 0 || !xrefStart) throw new Error("Unexpected PDF layout: no classic trailer");
  const trailer = text.slice(trailerStart, text.lastIndexOf("startxref"));
  const size = /\/Size\s+(\d+)/.exec(trailer)?.[1];
  const root = /\/Root\s+(\d+\s+\d+\s+R)/.exec(trailer)?.[1];
  const info = /\/Info\s+(\d+)\s+0\s+R/.exec(trailer)?.[1];
  if (!size || !root || !info) throw new Error("Unexpected PDF trailer");
  const current = new RegExp(`(?:^|\\n)${info} 0 obj\\s*<<([\\s\\S]*?)>>\\s*endobj`).exec(text);
  if (!current) throw new Error("Info dictionary not found");

  const extra = Object.entries(entries)
    .map(([key, value]) => `/${key} ${pdfString(value)}`)
    .join("\n");
  const separator = text.endsWith("\n") ? "" : "\n";
  const objectOffset = bytes.length + separator.length;
  const object = `${info} 0 obj\n<<${current[1].trim()}\n${extra}>>\nendobj\n`;
  const xrefOffset = objectOffset + object.length;
  const update =
    `${separator}${object}xref\n${info} 1\n${String(objectOffset).padStart(10, "0")} 00000 n \n` +
    `trailer\n<</Size ${size}\n/Root ${root}\n/Info ${info} 0 R\n/Prev ${xrefStart[1]}>>\n` +
    `startxref\n${xrefOffset}\n%%EOF\n`;
  writeFileSync(file, Buffer.concat([bytes, Buffer.from(update, "latin1")]));
}

const out = resolve(process.argv[2] ?? join(projectRoot, "public/nima-moradirad-resume.pdf"));
const executablePath = findChromium();
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage();
await page.goto(pathToFileURL(join(here, "resume.html")).href);
await page.evaluate(() => document.fonts.ready);

// The preview image is shown on the website, where the phone number must not
// appear. RESUME_PREVIEW=1 prints the same document without the phone link.
if (process.env.RESUME_PREVIEW === "1") {
  await page.addStyleTag({ content: '.contact a[href^="tel:"] { display: none; }' });
}

// A line that breaks after a hard hyphen ("cross-" / "platform") is extracted by
// PDF text tools as one word ("crossplatform"), which is what an applicant
// tracking system then indexes. Keep every hyphenated compound on one line.
await page.evaluate(() => {
  // The dash marker is an inline box, so the line break after <li> in the source
  // would survive as a word space and push the first line past the hanging indent.
  for (const item of document.querySelectorAll(".job li")) {
    const first = item.firstChild;
    if (first?.nodeType === Node.TEXT_NODE) first.nodeValue = first.nodeValue.replace(/^\s+/, "");
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    if (!/\S-\S/.test(node.nodeValue)) continue;
    if (node.parentElement.closest(".nb, .links, .contact, time")) continue;
    const fragment = document.createDocumentFragment();
    for (const part of node.nodeValue.split(/(\S*\S-\S\S*)/)) {
      if (/\S-\S/.test(part)) {
        const span = document.createElement("span");
        span.className = "nb";
        span.textContent = part;
        fragment.append(span);
      } else {
        fragment.append(part);
      }
    }
    node.replaceWith(fragment);
  }
});

const report = await page.evaluate(() => {
  const mm = (px) => Math.round((px * 25.4 * 10) / 96) / 10;
  const lines = (el) => {
    const height = parseFloat(getComputedStyle(el).lineHeight);
    return Math.round(el.getBoundingClientRect().height / height);
  };
  const pages = [...document.querySelectorAll(".page")].map((sheet) => {
    const main = sheet.querySelector("main");
    const last = main.lastElementChild.getBoundingClientRect().bottom;
    const limit = sheet.querySelector(".foot").getBoundingClientRect().top;
    return { id: sheet.id, spareMm: mm(limit - last) };
  });
  // A row is too wide when its last child ends to the right of the row itself.
  const wide = [
    ...document.querySelectorAll(".contact, .band-top, .job-head, .links, .strip, .role-row, .edu, .skills > div"),
  ]
    .filter((row) => {
      const edge = row.getBoundingClientRect().right;
      // 1.5 px tolerance: tracked caps are pulled right by their trailing letter-spacing on purpose.
      return [...row.children].some((child) => child.getBoundingClientRect().right > edge + 1.5);
    })
    .map((row) => `${row.className || row.tagName}: "${row.textContent.trim().slice(0, 40)}"`);
  // A header row that wraps means the title, role and place no longer fit beside the date.
  const wrapped = [...document.querySelectorAll(".job-title, .links")]
    .filter((row) => {
      const [first, ...rest] = [...row.children].map((child) => child.getBoundingClientRect());
      return rest.some((box) => box.top >= first.bottom - 1);
    })
    .map((row) => row.textContent.trim().replace(/\s+/g, " ").slice(0, 50));
  const bullets = [...document.querySelectorAll(".job li")].map((li) => ({
    lines: lines(li),
    text: li.textContent.trim().replace(/\s+/g, " ").slice(0, 46),
  }));
  const blocks = {
    lede: lines(document.querySelector(".lede")),
    trio: [...document.querySelectorAll(".trio p")].map(lines),
    about: [...document.querySelectorAll(".about")].map(lines),
    skills: [...document.querySelectorAll(".skills dd")].map(lines),
    stats: [...document.querySelectorAll(".stats span")].map((el) =>
      Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
    ),
  };
  return { pages, wide, wrapped, bullets, blocks };
});

console.log(report.pages.map((r) => `${r.id}: ${r.spareMm} mm spare`).join("  |  "));
console.log(`lines  lede ${report.blocks.lede}  trio ${report.blocks.trio.join("/")}  about ${report.blocks.about.join("/")}`);
console.log(`       skills ${report.blocks.skills.join("")}  stat captions ${report.blocks.stats.join("")}`);
console.log(`       bullets ${report.bullets.map((b) => b.lines).join("")}`);

await page.pdf({
  path: out,
  format: "A4",
  printBackground: true,
  preferCSSPageSize: true,
  tagged: true,
  outline: false,
});
const meta = await page.evaluate(() => ({
  author: document.querySelector('meta[name="author"]')?.content ?? "",
  subject: document.querySelector('meta[name="description"]')?.content ?? "",
  keywords: document.querySelector('meta[name="keywords"]')?.content ?? "",
}));
await browser.close();

// The Info dictionary is PDFDocEncoding here, so keep these three values ASCII.
const ascii = (value) => value.normalize("NFKD").replace(/[^\x20-\x7e]/g, "");
addDocumentInfo(out, {
  Author: ascii(meta.author),
  Subject: ascii(meta.subject),
  Keywords: ascii(meta.keywords),
});
console.log(`${out}  ${(statSync(out).size / 1024).toFixed(1)} KB`);

const problems = [];
for (const r of report.pages) {
  if (r.spareMm < MIN_SPARE_MM) problems.push(`${r.id} has only ${r.spareMm} mm above the footer`);
}
for (const row of report.wide) problems.push(`row wider than the page content: ${row}`);
for (const row of report.wrapped) problems.push(`header or link row wraps: ${row}`);
for (const b of report.bullets) {
  if (b.lines > MAX_BULLET_LINES) problems.push(`bullet runs to ${b.lines} lines: ${b.text}`);
}
for (const [name, counts] of Object.entries({ "skills row": report.blocks.skills, "stat caption": report.blocks.stats })) {
  counts.forEach((count, index) => {
    if (count > 1) problems.push(`${name} ${index + 1} wraps to ${count} lines`);
  });
}
if (problems.length) {
  console.error(`\n${problems.map((p) => `  ✗ ${p}`).join("\n")}`);
  process.exit(1);
}
