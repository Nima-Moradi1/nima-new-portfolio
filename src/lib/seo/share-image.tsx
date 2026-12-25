import { ImageResponse } from "next/og";
import { findCaseStudy, type ProjectSlug } from "@/content/project-evidence";
import { site } from "@/lib/site";
import { getPortfolio, getProjectStatusLabel, plainText } from "./catalog";
import { getSiteFacts } from "./facts";
import { SHARE_IMAGE_SIZE } from "./metadata";

/**
 * Share cards (Open Graph and Twitter), 1200x630. The renderer cannot shape
 * Persian, so every card is set in Latin from the English catalog and all
 * locales of a page share one file. The typeface is the Geist Regular that
 * `next/og` bundles, so no font file is added to the repository; hierarchy
 * comes from size and colour, not from weight.
 */

const CARD_LOCALE = "en";
const { brand } = site;

/** Plain text for the card: no emphasis markers, no en dashes. */
const cardText = (value: string) => plainText(value).replaceAll("–", "-");

type CardProps = {
  label: string;
  title: string;
  titleSize: number;
  subtitle: string;
  detail?: string;
  badge?: string;
  footer: string;
};

function Card({
  label,
  title,
  titleSize,
  subtitle,
  detail,
  badge,
  footer,
}: CardProps) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: 72,
        background: brand.ink,
        color: brand.paper,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {/* The brand mark of the favicon, drawn from the same path. */}
          <svg width="56" height="56" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="16" fill={brand.surface} />
            <path d="M16 47V17h8l16 19V17h8v30h-8L24 28v19z" fill={brand.signal} />
          </svg>
          <div
            style={{
              fontSize: 22,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: brand.mutedBright,
            }}
          >
            {label}
          </div>
        </div>
        {badge ? (
          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              border: `2px solid ${brand.lineStrong}`,
              borderRadius: 999,
              background: brand.surface,
              fontSize: 24,
              color: brand.paper,
            }}
          >
            {badge}
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            width: 96,
            height: 6,
            borderRadius: 999,
            background: brand.signal,
            marginBottom: 36,
          }}
        />
        <div
          style={{
            fontSize: titleSize,
            lineHeight: 1.04,
            letterSpacing: -titleSize * 0.035,
          }}
        >
          {title}
        </div>
        <div
          style={{
            marginTop: 24,
            fontSize: 38,
            lineHeight: 1.25,
            color: brand.paper,
          }}
        >
          {subtitle}
        </div>
        {detail ? (
          <div
            style={{
              marginTop: 18,
              maxWidth: 980,
              fontSize: 27,
              lineHeight: 1.4,
              color: brand.muted,
            }}
          >
            {detail}
          </div>
        ) : null}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingTop: 28,
          borderTop: `2px solid ${brand.line}`,
          fontSize: 22,
          letterSpacing: 1,
          color: brand.mutedBright,
        }}
      >
        <div>{footer}</div>
        <div>{site.host}</div>
      </div>
    </div>
  );
}

function render(props: CardProps) {
  return new ImageResponse(<Card {...props} />, {
    ...SHARE_IMAGE_SIZE,
    // The address of a card never changes, so it must not be cached as
    // immutable (the default of ImageResponse): a day, refreshed in the
    // background, like the other deploy-versioned files.
    headers: {
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}

export function homeShareImage() {
  const facts = getSiteFacts(CARD_LOCALE);
  const { identity } = getPortfolio(CARD_LOCALE);
  return render({
    label: "Portfolio",
    title: facts.name,
    titleSize: 104,
    subtitle: facts.role,
    detail: cardText(identity.positioning),
    footer: cardText(identity.availability.split(". ")[0].replace(/\.$/, "")),
  });
}

export function caseStudyShareImage(slug: ProjectSlug) {
  const facts = getSiteFacts(CARD_LOCALE);
  const project = findCaseStudy(getPortfolio(CARD_LOCALE).projects, slug);
  const roleLine = [project.role, project.period].filter(Boolean).join(", ");
  return render({
    label: "Case study",
    title: project.title,
    titleSize: project.title.length > 14 ? 84 : 104,
    subtitle: cardText(roleLine || project.category),
    detail: roleLine ? cardText(project.category) : undefined,
    badge: getProjectStatusLabel(CARD_LOCALE, project),
    footer: `${facts.name}, ${facts.role}`,
  });
}
