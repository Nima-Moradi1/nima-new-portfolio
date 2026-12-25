// @vitest-environment node
// next.config.js loads the next-intl plugin, which only runs under Node.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { NextConfig } from "next";
import { afterEach, describe, expect, it, vi } from "vitest";

const root = process.cwd();
const require = createRequire(import.meta.url);

type HeaderRule = {
  source: string;
  headers: Array<{ key: string; value: string }>;
};

/** Loads next.config.js as the given environment would. */
async function headerRules(environment: string): Promise<HeaderRule[]> {
  vi.stubEnv("NODE_ENV", environment);
  const file = require.resolve("../../next.config.js");
  delete require.cache[file];
  const config = require(file) as NextConfig;
  return (await config.headers?.()) ?? [];
}

const headersOf = (rules: HeaderRule[], source: string) =>
  Object.fromEntries(
    (rules.find((rule) => rule.source === source)?.headers ?? []).map(
      (header) => [header.key, header.value],
    ),
  );

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("security headers", () => {
  it("sends the full set on every route in production", async () => {
    const all = headersOf(await headerRules("production"), "/(.*)");
    // No nonce and no hash: pages stay static, so the policy is one string.
    expect(all["Content-Security-Policy"].split("; ")).toEqual([
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "connect-src 'self'",
      "worker-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      "upgrade-insecure-requests",
    ]);
    expect(all["Strict-Transport-Security"]).toMatch(/^max-age=\d{8,}/);
    expect(all["X-Content-Type-Options"]).toBe("nosniff");
    expect(all["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(all["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(all["X-Frame-Options"]).toBe("DENY");
    for (const feature of ["camera", "microphone", "geolocation", "payment"])
      expect(all["Permissions-Policy"]).toContain(`${feature}=()`);
  });

  it("relaxes the policy only for the development tooling", async () => {
    const csp = headersOf(await headerRules("development"), "/(.*)")[
      "Content-Security-Policy"
    ];
    expect(csp).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
    expect(csp).toContain("connect-src 'self' ws: wss:");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("caches assets, icons and the résumé for a bounded time", async () => {
    const rules = await headerRules("production");
    for (const source of [
      "/assets/:path*",
      "/icons/:path*",
      "/nima-moradirad-resume.pdf",
    ]) {
      expect(headersOf(rules, source)["Cache-Control"], source).toMatch(
        /^public, max-age=\d{4,}, stale-while-revalidate=\d{5,}$/,
      );
    }
    const pages = rules.find((rule) => rule.source.includes("[^.]*"));
    expect(pages?.headers).toEqual([
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
    ]);
  });
});

describe("locale cookie", () => {
  it("is SameSite=Lax, and Secure in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    const { routing } = await import("@/i18n/routing");
    expect(routing.localeCookie).toMatchObject({
      sameSite: "lax",
      secure: true,
    });
  });

  it("is not Secure on a development host", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.resetModules();
    const { routing } = await import("@/i18n/routing");
    expect(routing.localeCookie).toMatchObject({
      sameSite: "lax",
      secure: false,
    });
  });
});

describe("removed contact backend", () => {
  it("has no contact route, schema or form library left", () => {
    expect(existsSync(join(root, "src/app/api/contact"))).toBe(false);
    expect(existsSync(join(root, "src/lib/contact-schema.ts"))).toBe(false);
    expect(existsSync(join(root, "src/app/api/health/route.ts"))).toBe(true);
    const manifest = JSON.parse(
      readFileSync(join(root, "package.json"), "utf8"),
    ) as { dependencies: Record<string, string> };
    for (const name of ["react-hook-form", "@hookform/resolvers", "zod"])
      expect(manifest.dependencies[name], name).toBeUndefined();
  });

  it("keeps the health route free of anything but the deployment SHA", () => {
    const source = readFileSync(
      join(root, "src/app/api/health/route.ts"),
      "utf8",
    );
    expect(source.match(/process\.env\.\w+/g)).toEqual([
      "process.env.DEPLOYMENT_SHA",
    ]);
  });
});

describe("deployment scripts", () => {
  const verify = readFileSync(join(root, "deploy/verify.mjs"), "utf8");
  const release = readFileSync(join(root, "deploy/release.mjs"), "utf8");
  const workflow = readFileSync(
    join(root, ".github/workflows/deploy-liara.yml"),
    "utf8",
  );

  it("verifies the assistant files and the new assets after a deploy", () => {
    for (const path of [
      "/llms.txt",
      "/llms-full.txt",
      "/assets/hero/desk-still-light.webp",
      "/assets/hero/desk-still.webp",
      "/nima-moradirad-resume.pdf",
    ])
      expect(verify).toContain(path);
  });

  it("stops a stalled upload without changing the deployment target", () => {
    expect(release).toContain("LIARA_STALL_SECONDS");
    expect(release).toContain("LIARA_DEPLOY_LIMIT_SECONDS");
    expect(workflow).toContain("LIARA_STALL_SECONDS");
    for (const flag of [
      '"--app=nimamoradirad"',
      '"--platform=docker"',
      '"--port=3000"',
    ])
      expect(release).toContain(flag);
    expect(workflow).toContain("secrets.LIARA_API_TOKEN");
  });
});
