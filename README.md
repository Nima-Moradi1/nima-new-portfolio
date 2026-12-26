# Nima Moradirad - engineering portfolio

Employer-focused portfolio for Nima Moradirad, Software Engineer, App Developer and Frontend Chapter Lead. Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, next-intl, and accessible Radix/shadcn primitives. The existing dark/green identity and English, Persian RTL, and German routes are preserved.

## What visitors can inspect

- A hero whose single H1 carries the name and the role, with work and résumé links, available without a loading gate.
- Professional experience first, then skills, the AI-driven engineering workflow, then projects. Selected work is Hesabo, Robook, Boof, Telsi ERP, Telsi 2.0, Zino and PTS Guard; 3D Online Shop, Moradi Gallery and Lingo Learn follow as earlier work.
- Six professional role entries in a vertical chronology, eight capability groups that each link to a case study, About, education, languages, and direct contact links.
- Nine case studies with role, period, impact, engineering decisions, a cover image and public links. Confidential, internal and pre-release projects carry a neutral status chip and link nowhere outside the site.
- An optional workstation scene. Its default still is a genuine capture of the existing scene; the Three.js code loads only after **Explore 3D**. A conventional header control changes theme independently.
- The original selectable-text, two-page résumé supplied by the owner. The original public URL is retained.

## Development

Node.js 20.9+ and npm 10+ are required. Production CI uses pinned Node 22.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

The default local address is http://localhost:3000.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Playwright browser checks can use installed Chrome. Set `PLAYWRIGHT_CHROME=1` when Chromium is unavailable. The browser suite starts a production server unless `PLAYWRIGHT_BASE_URL` points to an already running server.

## Content and routes

Edit `src/messages/{en,fa,de}/portfolio.json` for identity, chronology, projects, skills, the AI-driven engineering block, education, and social profiles. `common.json` holds interface labels. `src/types/portfolio.ts` is the content contract; every locale keeps the same keys, ids, image paths and link destinations.

Case studies live at `/projects/<slug>` with the usual locale prefix: `hesabo`, `robook`, `boof`, `telsi-erp`, `telsi-app`, `zino`, `pts-guard`, `3d-online-shop` and `moradi-gallery`. `projectSlugs` in `src/content/project-evidence.ts` is the registry. Each slug needs one 18-line wrapper folder under `src/app/[locale]/projects/`, one project with `href: "/projects/<slug>"` and a `caseStudy` in every locale, and one entry in `caseStudySlugs` in `deploy/verify.mjs`. The sitemap and the share image are derived from the registry and the project's cover. `tests/unit/project-routes.test.ts` fails when any of these drift apart.

A project's `href` is its internal case study only. Public destinations go in `links` (id, localized label, https URL) and always open in a new tab with `rel="noopener noreferrer"`. A project with a `badge` (`confidential`, `internal` or `pre-release`) has no links at all. To retire a project, delete its route folder, content and assets and add its slug to `removedSlugs` in `deploy/verify.mjs`, which checks after every deploy that the route answers 404.

To update the résumé, run `node scripts/generate-resume.mjs <original.pdf>` to copy the owner-supplied PDF unchanged. Render the resulting PDF with Poppler, inspect it, and regenerate `public/assets/nima-moradirad-resume-preview.webp` from the first page before publication. Keep historical job titles and factual dates synchronized with the site. Never include private credentials or unsupported metrics.

## Deployment

Pushing `main` runs `.github/workflows/deploy-liara.yml`: lint, types, unit tests, one Linux production build, container smoke checks, deployment, and exact-release verification. Required secret: `LIARA_API_TOKEN`. Configure `NEXT_PUBLIC_SITE_URL=https://nimamoradirad.com` in production. Deployment scripts live under `deploy/`; the Linux standalone runtime is the deployment artifact.

The site has no contact form and no contact API: contact is direct email, LinkedIn and GitHub, and the résumé is a PDF download. The only API route is `/api/health`, which the deploy verifier reads. If the upload to Liara stalls, `deploy/release.mjs` stops the Liara CLI and fails with the reason (limits: `LIARA_STALL_SECONDS`, `LIARA_DEPLOY_LIMIT_SECONDS`). `/llms.txt`, `/llms-full.txt` and `/projects/<slug>.md` are generated from the English catalog at build time. No analytics or trackers are installed. No portfolio service worker is registered.

## Evidence and boundaries

See [implementation notes](docs/employer-focused-implementation.md), [design system](DESIGN_SYSTEM.md), [performance](PERFORMANCE.md), and [asset provenance](ASSET_LICENSES.md). Historical verification documents describe their own revisions; they are not current performance measurements. Private employer applications and data are not published. Boof is confidential until its public launch, Telsi ERP is an internal platform and Telsi 2.0 is pre-release: their pages show architecture diagrams, not product screens. Moradi Gallery and 3D Online Shop are early MVPs of confidential platforms.
