import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const [origin, sha, attempts = "1"] = process.argv.slice(2);
assert(
  origin && /^[a-f0-9]{40}$/.test(sha),
  "Usage: verify.mjs <origin> <commit SHA> [attempts]",
);
const assets = new Set();

// Keep in step with projectSlugs in src/content/project-evidence.ts
// (tests/unit/project-routes.test.ts fails when the two lists differ).
const caseStudySlugs = [
  "hesabo",
  "robook",
  "boof",
  "telsi-erp",
  "telsi-app",
  "zino",
  "pts-guard",
  "3d-online-shop",
  "moradi-gallery",
];
// Projects that were published once. Their routes must answer 404 now.
const removedSlugs = [
  "azita-mohajer",
  "tarabari-nima",
  "xo-arena",
  "emerald-case",
];

async function request(path) {
  const response = await fetch(new URL(path, origin), {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { "Cache-Control": "no-cache" },
  });
  assert.equal(response.status, 200, `${path}: HTTP ${response.status}`);
  return response;
}

/**
 * The files for assistants are generated at build time from the English
 * catalog. A deployment without them, or with a file that lost a project,
 * must fail: they are the only place some crawlers read.
 */
async function verifyAssistantFiles() {
  const { projects, identity } = JSON.parse(
    await readFile("src/messages/en/portfolio.json", "utf8"),
  );
  const files = {};
  for (const path of ["/llms.txt", "/llms-full.txt"]) {
    const response = await request(path);
    assert.match(
      response.headers.get("content-type") || "",
      /^text\/plain;\s*charset=utf-8/i,
      `${path}: wrong content type`,
    );
    const text = await response.text();
    assert(
      text.startsWith(`# ${identity.name}\n`),
      `${path}: not the generated file`,
    );
    for (const project of projects)
      assert(text.includes(project.title), `${path}: ${project.title} missing`);
    for (const slug of removedSlugs)
      assert(!text.includes(slug), `${path}: removed project ${slug} remains`);
    files[path] = text;
  }
  assert(
    files["/llms-full.txt"].length > files["/llms.txt"].length * 3,
    "/llms-full.txt: the full content is missing",
  );
  for (const slug of caseStudySlugs) {
    const mirror = `/projects/${slug}.md`;
    assert(
      files["/llms.txt"].includes(`${mirror})`),
      `/llms.txt: no link to ${mirror}`,
    );
    const response = await request(mirror);
    assert.match(
      response.headers.get("content-type") || "",
      /^text\/markdown/i,
      `${mirror}: wrong content type`,
    );
    assert.match(await response.text(), /^# \S/, `${mirror}: empty mirror`);
  }
  console.log(
    `Verified /llms.txt, /llms-full.txt and ${caseStudySlugs.length} Markdown mirrors`,
  );
}

async function verify() {
  assets.clear();
  const health = await request(`/api/health?verify=${sha}-${Date.now()}`);
  assert.match(health.headers.get("cache-control") || "", /no-store/);
  assert.equal(
    (await health.json()).sha,
    sha,
    "Live release is a different commit",
  );

  for (const locale of ["en", "fa", "de"]) {
    const prefix = locale === "en" ? "" : `/${locale}`;
    const copy = JSON.parse(
      await readFile(`src/messages/${locale}/portfolio.json`, "utf8"),
    );
    for (const route of [
      prefix || "/",
      ...caseStudySlugs.map((slug) => `${prefix}/projects/${slug}`),
    ]) {
      const response = await request(route);
      assert.equal(
        response.headers.get("x-deployment-sha"),
        sha,
        `${route}: stale release`,
      );
      const html = await response.text();
      assert.match(
        html,
        new RegExp(`<html\\b[^>]*\\blang="${locale}"`),
        `${route}: wrong locale`,
      );
      const escape = (value) =>
        value
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;")
          .replaceAll('"', "&quot;")
          .replaceAll("'", "&#x27;");
      const isHome = route === (prefix || "/");
      const project = copy.projects.find((p) => route === `${prefix}${p.href}`);
      assert(
        isHome || project?.caseStudy?.title,
        `${route}: no case-study content in ${locale}/portfolio.json`,
      );
      const expectedTitle = isHome
        ? copy.identity.role
        : project.caseStudy.title;
      assert(
        html.includes(escape(expectedTitle)),
        `${route}: current professional content missing`,
      );
      for (const slug of removedSlugs)
        assert(
          !html.includes(slug),
          `${route}: reference to removed project ${slug} remains`,
        );
      if (project?.statusNote)
        assert(
          html.includes(escape(project.statusNote)),
          `${route}: project status missing`,
        );
      const references = [...html.matchAll(/(?:src|href)="([^"<>]+)"/g)].map(
        (match) => match[1].replaceAll("&amp;", "&"),
      );
      const chunks = references.filter(
        (url) =>
          url.startsWith("/_next/static/") && /\.(?:js|css)(?:\?|$)/.test(url),
      );
      assert(
        chunks.some((url) => /\.js(?:\?|$)/.test(url)),
        `${route}: JavaScript missing`,
      );
      assert(
        chunks.some((url) => /\.css(?:\?|$)/.test(url)),
        `${route}: stylesheet missing`,
      );
      chunks.forEach((url) => assets.add(url));
      console.log(`Verified ${route}: ${locale}, ${sha.slice(0, 7)}`);
    }
    for (const slug of removedSlugs) {
      const removedRoute = `${prefix}/projects/${slug}`;
      const removedResponse = await fetch(new URL(removedRoute, origin), {
        redirect: "error",
        signal: AbortSignal.timeout(15000),
        headers: { "Cache-Control": "no-cache" },
      });
      if (removedResponse.status === 200) {
        // Next.js can stream the 404 UI after sending HTTP headers. In that
        // case, require its noindex marker and 404 fallback in the HTML.
        const removedHtml = await removedResponse.text();
        assert.match(
          removedHtml,
          /<meta name="robots" content="noindex[^"]*"\s*\/>/,
        );
        assert.match(removedHtml, /NEXT_HTTP_ERROR_FALLBACK;404/);
      } else {
        assert.equal(
          removedResponse.status,
          404,
          `${removedRoute}: removed project is still published`,
        );
      }
    }
  }

  await verifyAssistantFiles();

  assets.add("/assets/hero/desk-still.webp");
  // The light still of the hero ships with the rebuilt 3D scene. It is
  // verified from the first build that contains it.
  const lightStill = "/assets/hero/desk-still-light.webp";
  if (existsSync(`public${lightStill}`)) assets.add(lightStill);
  for (const icon of ["/favicon.ico", "/icons/icon-192.png"]) assets.add(icon);
  assets.add("/assets/nima-moradirad-resume-preview.webp");
  assets.add("/nima-moradirad-resume.pdf");
  // Compare bytes, so a 200 response containing an error page or old asset fails.
  for (const asset of assets) {
    const path = decodeURIComponent(new URL(asset, origin).pathname);
    const local = path.startsWith("/_next/")
      ? path.replace("/_next/", ".next/")
      : `public${path}`;
    const expected = await readFile(local);
    const actual = Buffer.from(await (await request(asset)).arrayBuffer());
    const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
    assert.equal(
      hash(actual),
      hash(expected),
      `${path}: deployed asset differs from tested build`,
    );
  }
  console.log(
    `Verified ${assets.size} assets against the build on disk at ${origin}`,
  );
}

for (let attempt = 1; ; attempt++) {
  try {
    await verify();
    break;
  } catch (error) {
    console.error(`Verification ${attempt}/${attempts}: ${error.message}`);
    if (attempt >= Number(attempts)) {
      process.exitCode = 1;
      break;
    }
    await delay(10000);
  }
}
