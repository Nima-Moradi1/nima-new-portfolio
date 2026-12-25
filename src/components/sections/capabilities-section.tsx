import { useTranslations } from "next-intl";
import { usePortfolio } from "@/content/use-portfolio";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import { caseStudyTitles } from "./case-study-titles";
import styles from "./portfolio-layout.module.css";

export function CapabilitiesSection() {
  const portfolio = usePortfolio();
  const t = useTranslations("Employer");
  const titles = caseStudyTitles(portfolio.projects);
  return (
    <section
      className={styles.section}
      id="capabilities"
      aria-labelledby="capabilities-title"
    >
      <div className={styles.shell}>
        <h2 className={styles.heading} id="capabilities-title">
          {t("skills")}
        </h2>
        <div className={styles.skills}>
          {portfolio.capabilities.map((group) => {
            const evidenceTitle = group.evidenceHref
              ? titles.get(group.evidenceHref)
              : undefined;
            return (
              <article className={styles.skill} key={group.id}>
                <h3>{group.title}</h3>
                <p className={styles.body}>
                  <EmphasizedText text={group.description} />
                </p>
                <ul className={styles.tags}>
                  {group.skills.map((skill) => (
                    <li key={skill}>
                      <Badge variant="outline">
                        <bdi dir="ltr" translate="no">
                          {skill}
                        </bdi>
                      </Badge>
                    </li>
                  ))}
                </ul>
                {group.evidenceHref && evidenceTitle ? (
                  <Link className={styles.link} href={group.evidenceHref}>
                    {t("caseStudy")}: {evidenceTitle}
                  </Link>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
