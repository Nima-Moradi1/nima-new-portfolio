import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import { currentRoleIds } from "@/content/current-roles";
import { usePortfolio } from "@/content/use-portfolio";
import { reveal } from "@/lib/reveal-props";
import styles from "./experience-section.module.css";
import shared from "./section.module.css";

/**
 * Experience as a timeline: period, company and role in a narrow column that
 * sticks on desktop, the work beside it on a rail. A role that is still held
 * carries the one signal badge and a filled node; earlier roles are quieter.
 */
export function ExperienceSection() {
  const { experience } = usePortfolio();
  const t = useTranslations("Employer");
  const ui = useTranslations("Ui.experience");
  const a11y = useTranslations("A11y");

  return (
    <section
      className={shared.section}
      id="experience"
      aria-labelledby="experience-title"
    >
      <div className={shared.shell}>
        <h2
          className={`${shared.heading} ${shared.head}`}
          id="experience-title"
          {...reveal()}
        >
          {t("experience")}
        </h2>
        <ol className={styles.timeline}>
          {experience.map((role) => {
            const isCurrent = currentRoleIds.has(role.id);
            return (
              <li key={role.id} {...reveal()}>
                <article
                  className={styles.role}
                  id={`experience-${role.id}`}
                  data-current={isCurrent}
                >
                  <header className={styles.meta}>
                    <p className={shared.label}>
                      <bdi>{role.period}</bdi>
                    </p>
                    <h3 className={styles.company}>
                      {role.companyUrl ? (
                        <a
                          className={styles.companyLink}
                          href={role.companyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${role.company} (${a11y("externalSuffix")})`}
                        >
                          {role.company}
                          <ArrowUpRight aria-hidden="true" />
                        </a>
                      ) : (
                        role.company
                      )}
                    </h3>
                    <p className={styles.roleTitle}>{role.role}</p>
                    {role.location ? (
                      <p className={styles.location}>{role.location}</p>
                    ) : null}
                    {isCurrent ? (
                      <Badge variant="signal" className={styles.current}>
                        {ui("current")}
                      </Badge>
                    ) : null}
                  </header>
                  <div className={styles.body}>
                    {role.summary ? (
                      <p className={shared.copy}>{role.summary}</p>
                    ) : null}
                    <ul className={`${shared.copy} ${styles.highlights}`}>
                      {role.highlights.map((text) => (
                        <li key={text}>
                          <EmphasizedText text={text} />
                        </li>
                      ))}
                    </ul>
                    <ul className={shared.tags} aria-label={t("technologies")}>
                      {role.technologies.map((technology) => (
                        <li key={technology}>
                          <Badge variant="tech">
                            <bdi dir="ltr" translate="no">
                              {technology}
                            </bdi>
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
