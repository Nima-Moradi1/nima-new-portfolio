# Design system

The single source of truth is `src/app/globals.css`. This file describes what is in it and how to use it. If the two
disagree, the code is right and this file has a bug.

Design read: a senior engineer's portfolio for recruiters and engineering leads. Dark, precise, calm. Ink surfaces,
paper text and ONE lime accent. Geist and Geist Mono for Latin, IRANYekanX for Persian.

## Colour

One accent family. No other hue exists; there are no gradients except the faint page glow behind the hero, no outer
glows, no pure black and no pure white.

| Token                 | Dark                      | Light                   | Use                                            |
| --------------------- | ------------------------- | ----------------------- | ---------------------------------------------- |
| `--ink`               | `#090b0a`                 | `#f2f4ef`               | Page background                                |
| `--ink-soft`          | `#111411`                 | `#e8ece5`               | Cards, the one tinted band                     |
| `--surface`           | `#151915`                 | `#dce2d8`               | Lead cell, status badge fill, hover fill       |
| `--surface-lift`      | `#1b201b`                 | `#fafbf8`               | Raised surface                                 |
| `--paper`             | `#f1f4ec`                 | `#171a15`               | Headings, emphasised words                     |
| `--muted-bright`      | `#c9cec6`                 | `#33382f`               | Body copy                                      |
| `--muted`             | `#9ba399`                 | `#535b50`               | Labels, dates, quiet copy                      |
| `--line`              | paper at 14%              | paper at 14%            | Hairline border                                |
| `--line-strong`       | paper at 26%              | paper at 28%            | Strong border, scrollbar thumb                 |
| `--signal`            | `#b8ff45`                 | `#3b650c`               | Primary fill, focus, progress, active state    |
| `--signal-soft`       | `#ddff9f`                 | `#315b08`               | Links and small signal labels                  |
| `--signal-wash`       | signal at 9%              | signal at 9%            | Tint behind the signal badge                   |
| `--error`             | `#ff9b8b`                 | `#a43c2b`               | Failure text only                              |
| `--header-glass`      | ink at 78%                | ink at 80%              | Header behind the blur                         |
| `--floating-surface`  | ink-soft at 96%           | surface-lift at 97%     | Floating menu                                  |

Rules:

- `--signal` is for fills, focus and state. `--signal-soft` is for text. Body text is never signal coloured.
- Links are the only coloured inline text. Highlighted words (`**bold**` in a catalog, rendered by `EmphasizedText`)
  are weight 600 in `--paper`: no background, no underline, no hue.
- Every text pair passes WCAG AA in both themes. `prefers-contrast: more` raises `--muted`, `--line` and
  `--line-strong` per theme.
- Tailwind reads the same values through `@theme inline` (`bg-background`, `text-foreground`, `bg-primary`,
  `border-border`, `border-line-strong`, `bg-surface`, `text-signal-soft`, `text-muted-bright`, `bg-accent`).

## Type

| Token               | Size                               | Use                                |
| ------------------- | ---------------------------------- | ---------------------------------- |
| `--text-display`    | 40 to 72px, fluid                  | Name in the hero h1                |
| `--text-title`      | 32 to 52px, fluid                  | Page h1 on case studies            |
| `--text-heading`    | 28 to 40px, fluid                  | Section h2, lead card title        |
| `--text-subheading` | 20 to 24px, fluid                  | h3, card titles                    |
| `--text-lead`       | 17 to 20px, fluid                  | Hero lead, section lede            |
| `--text-body`       | 17px                               | Copy                               |
| `--text-small`      | 15px                               | Controls, links, meta              |
| `--text-micro`      | 12px (13px in Persian)             | Badges, mono labels. The minimum.  |

- Weights: `--weight-regular` 400, `--weight-medium` 500, `--weight-semibold` 600, `--weight-display` 640.
- Leading: `--leading-display`, `--leading-heading`, `--leading-subheading`, `--leading-body`.
- Tracking only on display and heading sizes: `--tracking-display`, `--tracking-heading`.
- Mono (`--font-label`) only for small labels, dates, numbers and code.
- Persian overrides the leading, tracking and weight tokens under `html[lang="fa"]`, so a component that reads the
  tokens needs no Persian rule. Persian words on another page get the Persian face through `:lang(fa)`.
- Nothing on the site is smaller than 12px.

## Radius, borders, elevation

- Radius, exactly three plus pill: `--radius-compact` 8px (chips inside cards), `--radius-control` 12px (menus, inset
  panels), `--radius-card` 20px (cards, images, dialogs), `--radius-pill` (buttons, badges, header controls). Every
  Tailwind `rounded-*` step maps onto one of them.
- Borders, exactly two recipes: hairline `1px solid var(--line)` and strong `1px solid var(--line-strong)`. No coloured
  side bars, no double borders, no border under every row of a list.
- Elevation, two shadows tinted to the ink hue: `--shadow-menu` (floating menu) and `--shadow-dialog` (sheet, dialog;
  `--shadow-elevation` is its alias). Cards have no shadow.

## Focus

ONE focus style: `outline: 2px solid var(--signal)` with a 3px offset, on everything that takes keyboard focus. It is
declared outside the cascade layers, so no utility can remove it. A control clipped by its parent sets
`--focus-offset: -2px`. A project card moves the outline to its stretched hit area. Never write `outline: none` for a
control.

## Motion

- Durations: `--duration-fast` 150ms, `--duration-base` 240ms, `--duration-slow` 420ms. One easing: `--ease-out`.
- Animate `transform` and `opacity` only. Colour may transition on hover and state changes. Never `transition: all`.
- Scroll reveals: put `data-reveal` on an element, or spread `reveal(index)` from `src/lib/reveal-props.ts` to stagger
  siblings. The element fades in and rises `--reveal-distance` (20px). CSS view timelines drive it; where they are
  missing, one IntersectionObserver in `src/lib/reveal.ts` does. Without JavaScript, under reduced motion and in print
  the content is simply visible.
- Micro-interactions: button press (1px), card hover (image scale 1.02 inside its frame, arrow nudge), link underline
  draw (`.text-link`), header progress, theme cross-fade (View Transitions API).
- Direction tokens mirror transforms in Persian: `--inline-start`, `--inline-end`, `--inline-nudge`,
  `--directional-icon-scale`.
- No infinite loops outside the 3D scene, no custom cursor, no parallax on text, no motion library on the first route.
- The hero never animates in, so the largest paint is never delayed.

## Layout

- One container: `--content-width` 75rem with `--gutter` on each side. One section rhythm: `--section-space`.
- Breakpoints, mobile first, four names: `sm` 40rem, `md` 48rem, `lg` 64rem, `xl` 80rem. CSS Modules write them as
  `@media (min-width: 48rem)`.
- Layers: `--z-progress` 1 (inside the header), `--z-header` 40, `--z-sheet` 50, `--z-menu` 160, `--z-dialog` 200,
  `--z-skip-link` 1000.
- Header: fixed, one line at every width, `--header-height` 60px, 64px from `lg`. The ONE anchor offset is
  `scroll-padding-top` on `html`; sections add no scroll margin.
- Logical properties only (`inset-inline-start`, `padding-inline`, `border-inline-start`), so Persian mirrors itself.
- Interactive targets are at least 44px tall. Safe-area insets are respected in the header, the sheet and the footer.

## Components

### Button (`src/components/ui/button.tsx`)

The pill recipe. Buttons, header pills, the theme toggle, the locale trigger and the sheet close are all built from
`buttonVariants`.

| Variant   | Look                                        | Use                                   |
| --------- | ------------------------------------------- | ------------------------------------- |
| `default` | Signal fill, ink text                       | The one primary action of a view      |
| `outline` | Strong hairline, transparent                | Secondary actions and header controls |
| `ghost`   | No border until hover                       | Icon buttons inside a surface         |
| `link`    | Signal-soft text, underlined                | Inline button that reads as a link    |

Sizes: `default` (44px), `sm` (36px, pointer layouts only), `icon` (44px square).

### Badge (`src/components/ui/badge.tsx`)

Every badge is a 12px pill with a hairline border. Three meanings, no others:

| Variant  | Look                                   | Use                                                              |
| -------- | -------------------------------------- | ---------------------------------------------------------------- |
| `tech`   | Outline, muted-bright text             | A technology name. At most five on a card.                       |
| `status` | Surface fill, paper text, optional icon | Confidential (lock), Internal platform, Pre-release, MVP         |
| `signal` | Signal-soft text on the signal tint    | The single thing that matters in a card or section: "Current"    |

A status badge states a fact. It is never amber, never coloured and never an `<aside>`. At most one `signal` badge per
card. The earlier variant names (`outline`, `surface`, `default`, `secondary`, `muted`) render these three recipes.

### Links (`.text-link`)

An action link such as "Read case study: Hesabo". Signal-soft text, a hairline at rest, a signal line that draws from
the inline-start edge on hover, an arrow that nudges along the reading direction. External links add
`ArrowUpRight` and say "opens in a new tab" in their accessible name.

### Sheet and menu

`Sheet` is the modal surface (mobile navigation). It is named once, by its visible title. The locale menu is the one
floating menu: control radius, strong hairline, `--shadow-menu`, 44px rows.

### Scroll progress and scrollbars

A 2px signal bar is the first child of the header. It scales from the inline-start edge on a CSS scroll timeline; a
lazily loaded fallback writes `--scroll-progress` where timelines are missing. It is `aria-hidden` and hidden under
forced colours. Native scrollbars are thin and token coloured everywhere: 6px, pill thumb in `--line-strong` that
brightens to `--muted`, transparent track.

### Section recipes (`src/components/sections/section.module.css`)

`shell` (container), `section` (rhythm), `band` (the one tinted full-width band), `heading`, `lede`, `copy`, `label`
(small mono label) and `tags`.

### Case-study template (`src/components/projects/`)

One template for every `/projects/<slug>` route: `case-study-model.ts` derives dates, anchors and neighbours,
`case-study-article.tsx` renders them. Order: breadcrumb, h1 in `--text-title`, role line with the period as `<time>`,
summary, ONE `status` badge with one muted sentence, public links as buttons (the first is the primary), a facts `<dl>`,
the cover figure, impact, prose at 65ch with section h2 in `--text-subheading`, gallery, previous and next.

- The in-page section list is plain anchors with `data-section-link`, so the shared section spy marks the section being
  read. It is a horizontal strip below `lg` and a sticky rail beside the text from `lg`; the active mark is a 1px signal
  line on the rail.
- The title and the cover never animate in. Impact items, prose sections, gallery figures and the pager use
  `data-reveal`.

### 404 and error pages (`src/app/route-state.class-names.ts`)

A start-aligned column: mono label, h1 in `--text-title`, one sentence, then the actions from `buttonVariants`. ONE
primary action, back to the home page; the error page adds "Reconnect" as an outline button. Both render the skip link.

### Résumé dialog (`src/components/ui/resume-dialog.tsx`)

A native modal `<dialog>` driven by `useModalDialog` (focus trap, focus return, Escape, scroll lock). The element is
its own scrim (`--ink` at 78%, `--paper` at 46% in the light theme); the panel is `--surface-lift` with the strong
hairline, `--radius-card` and `--shadow-dialog`. The preview is the 893 by 1263 image of page 1, drawn at most 28rem
wide and labelled "Page 1 of 2". One download button (`RESUME_DOWNLOAD_NAME`) and one outline button that opens the
PDF. Preview and details sit side by side from `lg`.

## Home page composition

`top` hero (asymmetric split) · proof strip (four facts) · `experience` (timeline) · `capabilities` (bento of exactly
eight cells) · `ai-engineering` (four connected steps, then proof) · `work` (one feature, asymmetric grid, compact
rows) · `about` · `contact` · footer. The section ids are a public contract.

## Do and do not

- Do read tokens. Do not write a literal colour, radius, shadow, duration or z-index in a component.
- Do use one primary button per view. Do not add a second accent or a second filled surface.
- Do use `tech`, `status` and `signal`. Do not invent a badge colour.
- Do emphasise with weight. Do not colour, underline or highlight words inside copy.
- Do use logical properties. Do not write `left`, `right`, `margin-left` or `padding-right`.
- Do keep every icon from `lucide-react`. Do not draw icons by hand.
- Do check both themes and the Persian page. Do not ship text under 12px or a target under 44px tall.
- Do not add an eyebrow above every heading, numbered section labels, scroll cues, decorative dots or em dashes.
