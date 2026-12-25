# Pre-Publish Content Checklist

- [x] Identity, role, availability, email and positioning match the content brief of the December 2026 update.
- [x] Six roles, dates, employers, summaries, highlights, and technologies use facts from the content brief.
- [x] Nine projects are present, eight with a case study. Confidential, internal and pre-release projects carry a status chip and no external links.
- [x] LinkedIn and GitHub point to Nima Moradirad's supplied profiles.
- [x] Education and language proficiency are included.
- [x] The résumé PDF is linked from the header, the hero and the contact section.
- [ ] Every résumé link saves the file as `Nima-Moradirad-Resume.pdf` (`RESUME_DOWNLOAD_NAME` in `src/content/resume.ts`).
- [ ] The phone number appears only inside the résumé PDF, never in HTML, shipped JavaScript, JSON-LD, llms.txt, alt text or the preview image.
- [x] Portrait and résumé provenance are recorded in `ASSET_LICENSES.md`.
- [x] Experience chapters drive a scroll-controlled 3D book with button and keyboard alternatives.
- [x] The 3D pull-chain lamp controls a persistent light/dark theme.
- [x] Reduced-motion and unsupported-WebGL users receive complete semantic fallbacks.
- [ ] Replace `NEXT_PUBLIC_SITE_URL` with the production domain.
- [x] Contact is mailto and profile links only; the contact API and its Resend integration were removed.
- [ ] Run browser QA, axe, and Lighthouse on the deployed production URL.
- [ ] Review mobile, tablet, desktop, and ultrawide layouts in target browsers.
- [ ] Re-run the public-data and PDF privacy review after every résumé update.
