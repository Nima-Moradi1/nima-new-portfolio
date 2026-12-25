import { useTranslations } from "next-intl";
import { usePortfolio } from "@/content/use-portfolio";
import { Badge } from "@/components/ui/badge";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import styles from "./portfolio-layout.module.css";

export function ExperienceSection() {
  const portfolio = usePortfolio();
  const t = useTranslations("Employer");
  const a11y = useTranslations("A11y");
  return (
    <section
      className={styles.section}
      id="experience"
      aria-labelledby="experience-title"
    >
      <div className={styles.shell}>
        <h2 className={styles.heading} id="experience-title">
          {t("experience")}
        </h2>
        <div className={styles.experience}>
          {portfolio.experience.map((role) => (
            <article
              className={styles.role}
              key={role.id}
              id={`experience-${role.id}`}
            >
              <div>
                <h3>
                  {role.companyUrl ? (
                    <a
                      className={styles.companyLink}
                      href={role.companyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${role.company} (${a11y("externalSuffix")})`}
                    >
                      {role.company}
                    </a>
                  ) : (
                    role.company
                  )}
                </h3>
                <p className={styles.roleTitle}>{role.role}</p>
                <p className={styles.period}>
                  <bdi className="whitespace-nowrap">{role.period}</bdi>
                </p>
                {role.location ? (
                  <p className={styles.period}>{role.location}</p>
                ) : null}
              </div>
              <div className={styles.roleBody}>
                {role.summary ? (
                  <p className={styles.body}>{role.summary}</p>
                ) : null}
                <ul className={`${styles.bullets} ${styles.body}`}>
                  {role.highlights.map((text) => (
                    <li key={text}>
                      <EmphasizedText text={text} />
                    </li>
                  ))}
                </ul>
                <ul className={styles.tags} aria-label={t("technologies")}>
                  {role.technologies.map((technology) => (
                    <li key={technology}>
                      <Badge variant="outline">
                        <bdi dir="ltr" translate="no">
                          {technology}
                        </bdi>
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
