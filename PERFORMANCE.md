# Performance strategy

The employer-focused revision renders professional text, ordinary navigation, projects, chronology, skills, and contact details without waiting for WebGL or video. The old full-page preloader and depth-scroll controller are not mounted.

The hero defaults to an optimized genuine scene capture. The Three.js/React Three Fiber module is imported only after explicit Explore 3D activation; closing it unmounts the scene. The scene retains its offscreen render-loop suspension. Mobile exposes a compact opt-in control; its preview and scene load when opened, preserving the initial reading layout. Desktop preloads the small static preview with high priority. Inner Suspense keeps asynchronous textures from suspending the canvas; readiness crossfades the preview only after a composed frame. Reduced motion uses demand rendering, and editor texture painting is capped at 15 Hz. Rotation is scoped to the canvas with existing Drei OrbitControls; semantic rotation buttons support keyboard access. Optional rendering failure leaves text and the static preview available.

Project covers and gallery images are WebP files under 150 KB with explicit dimensions and Next Image sizing, so they reserve their space before they load. A case-study cover loads with priority; card and gallery images load lazily. No project page ships video.

No portfolio service worker is registered. Résumé and preview updates retain stable public URLs; deployments verify the exact PDF bytes. The provider and cache configuration were preserved.

Targets are LCP <=2.5s, INP <=200ms, CLS <=0.1 at the field 75th percentile, separately for mobile and desktop. No field dataset or comparable before/after lab baseline is available for this revision. A browser smoke check or production build is not a field-performance measurement. Actual verification results are recorded in `docs/modernization-verification.md` (current revision) and historical `docs/employer-focused-implementation.md`.
