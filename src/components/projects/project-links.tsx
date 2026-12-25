import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { ProjectItem } from "@/types/portfolio";

type ProjectLinksProps = {
  project: Pick<ProjectItem, "title" | "href" | "links">;
  /** Cards also link to the case study; the case study itself does not. */
  includeCaseStudy?: boolean;
  /**
   * `links` (default) renders text links styled by the caller. `buttons`
   * renders the case-study actions: the first destination as the one primary
   * button of the page, the others as outline buttons.
   */
  appearance?: "links" | "buttons";
  className?: string;
  linkClassName?: string;
};

/**
 * The destinations of a project as one list: the internal case study (on
 * cards) and its public links. Confidential, internal and pre-release projects
 * have no public links, so nothing external is rendered for them.
 */
export function ProjectLinks({
  project,
  includeCaseStudy = false,
  appearance = "links",
  className,
  linkClassName,
}: ProjectLinksProps) {
  const t = useTranslations("Employer");
  const a11y = useTranslations("A11y");
  const caseStudyHref = includeCaseStudy ? project.href : undefined;
  if (!caseStudyHref && project.links.length === 0) return null;
  const asButtons = appearance === "buttons";

  return (
    <ul className={className} aria-label={`${t("links")}: ${project.title}`}>
      {caseStudyHref ? (
        <li>
          <Link
            className={linkClassName}
            href={caseStudyHref}
            aria-label={`${t("caseStudy")}: ${project.title}`}
          >
            {t("caseStudy")}
          </Link>
        </li>
      ) : null}
      {project.links.map((link, index) => {
        const anchor = (
          <a
            className={asButtons ? undefined : linkClassName}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${link.label}: ${project.title} (${a11y("externalSuffix")})`}
          >
            {link.label}
            <ArrowUpRight
              aria-hidden="true"
              size={16}
              className="rtl:-scale-x-100"
            />
          </a>
        );
        return (
          <li key={link.id}>
            {asButtons ? (
              <Button
                asChild
                variant={index === 0 ? "default" : "outline"}
                className={linkClassName}
              >
                {anchor}
              </Button>
            ) : (
              anchor
            )}
          </li>
        );
      })}
    </ul>
  );
}
