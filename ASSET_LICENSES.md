# Asset Licenses and Provenance

## Original project assets

The signal sculpture, interface composition, gradients, icon, and Open Graph artwork are generated from source code and CSS in this repository. The 3D workstation uses procedural geometry and the original generated painting documented below; it does not embed third-party models, video, or audio.

## Generated assets

- `public/assets/hero/senior-engineer-systems-painting.webp` — original mixed-media systems-architecture artwork generated for this portfolio with OpenAI's built-in image-generation tool on July 19, 2026. It was prompted without third-party logos, readable text, or stock imagery, then locally resized and encoded as WebP. The exact “Senior Software Engineer” title is rendered separately by the application for clarity.

## Fonts

- **Geist Sans** and **Geist Mono** are loaded through `next/font` and bundled into the production build. Geist is published by Vercel under the SIL Open Font License 1.1. See the [Geist repository](https://github.com/vercel/geist-font).
- **IRANYekanX** (Regular, Medium and Bold in `src/assets/fonts/iran-yekan/`) is loaded through `next/font/local` for Persian text. The files were supplied by the site owner; the licence for this typeface is not recorded in this repository.
- Share cards (`/og/*.png`) are set in the Geist Regular that `next/og` bundles, so no font file is committed for them.

## Icons

- Interface icons come from [Lucide](https://lucide.dev/), distributed under the ISC License.

## Runtime libraries

Third-party source dependencies retain their respective licenses. The principal libraries are Next.js, React, Three.js, React Three Fiber, Drei, Motion, React Hook Form, Zod, and clsx. See their package metadata and lockfile for exact versions and license declarations.

## User-provided assets

- `public/assets/nima-moradirad.jpg`: portrait extracted from the résumé supplied by Nima Moradirad; used as personal portfolio content.
- `public/nima-moradirad-resume.pdf` and its optimized WebP preview — the original two-page professional résumé supplied by Nima Moradirad for public portfolio use.

No third-party stock imagery is included. Personal résumé and portrait rights remain with Nima Moradirad.

## Employer-focused revision (22 October 2026)

- `public/assets/hero/desk-still.webp`: genuine browser capture of the existing portfolio workstation scene, with its decorative HTML labels hidden. Optimized locally to WebP; not a generated product screenshot.
- `public/assets/projects/3d-online-shop/boutique.webp`: genuine capture of the owner-confirmed personal project, rendered on 22 October 2026 from its public address of that time (the domain no longer resolves and the site does not link it). The project contains SAROCHI product/brand material; this portfolio capture documents that actual implementation and does not assert ownership of the retailer's brand or photographs.
- `public/nima-moradirad-resume.pdf` and its preview: regenerated from the supplied, corrected portfolio content; selectable text. That October file carried no phone number. It was replaced on 25 December 2026 by the two-page résumé built from `scripts/resume/`, which shows the phone number by the owner's choice. The phone number belongs in the PDF only; `docs/CONTENT_CHECKLIST.md` tracks the preview image.

## Project images (25 December 2026)

Every file in this section is written by `node scripts/generate-project-covers.mjs` from the sources in `scripts/covers/`. Project images are 1600x1000 WebP.

### Own screenshots of public pages

Captured on 25 December 2026 with headless Chromium as a signed-out visitor: no sign-in, no form submission, no cookie consent. The lossless captures are kept in `scripts/covers/captures/`. They document products Nima Moradirad built or works on. Logos, product names, product photographs and site copy remain with their owners, and the images claim no ownership of them.

- `public/assets/projects/hesabo/cover.webp`: the public sign-in page of panel.hesabo.app, cropped to the form, and the first intro screen of the employee app at hesabo.app, placed in a browser outline and a phone outline drawn in CSS.
- `public/assets/projects/robook/cover.webp`, `app.webp` and `mobile.webp`: robook.co and robook.co/app at desktop and phone width. Cropped above the book shelf and the experts band, so no third-party book cover and no portrait of a named person is included.
- `public/assets/projects/pts-guard/cover.webp`, `catalogue.webp` and `mobile.webp`: ptsguardco.com. The Persian home page in dark theme, the English product search, and the Persian home page and one product page at phone width. First viewport only: the footer and the contact details are not included. Catalogue product names and product photographs belong to their manufacturers.
- `public/assets/projects/zino/cover.webp`, `studio.webp` and `mobile.webp`: zinooshop.com, captured on 26 December 2026. The Persian home page, the 3D view of an under-sink drawer unit, and the home page and the cabinet-fit tool at phone width. Product photographs, 3D models and the logo belong to Zino.
- `public/assets/projects/lingo-learn/cover.webp`: the home page of lingo-learn.ir at 1600x1000, scrolled 150 px. The figures visible in it are the site's own statements.

### Original diagrams

- `public/assets/projects/boof/cover.webp`, `telsi-erp/cover.webp` and `telsi-app/cover.webp`: original information graphics authored as HTML and SVG in `scripts/covers/boof.html`, `telsi-erp.html` and `telsi-app.html` with `scripts/covers/cover.css`, using this site's own colour tokens. They contain no product interface, no client name and no third-party artwork. The padlock in the Boof chip is two SVG shapes written in the source.

### Re-encoded assets

- `public/assets/projects/moradi-gallery/cover.webp`: the earlier capture of the owner's public Moradi Gallery demo (1440x900 JPEG data), framed at its native size on the site's ink colour and re-encoded. The capture is kept as the source in `scripts/covers/captures/moradi-gallery-home-fa-desktop.jpg`; its former public copy, `moradi-gallery/homepage-fa.png`, is removed.
- `public/assets/nima-moradirad-avatar.webp` (192x192) and `public/assets/nima-moradirad-portrait.webp` (640x640): WebP derivatives of `public/assets/nima-moradirad.jpg`, which is kept as the original.

### Fonts used to render the diagrams

- `scripts/covers/fonts/geist-latin.woff2` and `geist-mono-latin.woff2`: the Latin subsets of Geist and Geist Mono (SIL Open Font License 1.1, see "Fonts" above), copied unmodified from the installed `next` package. The generator uses them to draw the text of the covers. They are not served to visitors.
