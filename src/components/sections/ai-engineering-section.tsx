import { useFormatter, useTranslations } from "next-intl";
import { usePortfolio } from "@/content/use-portfolio";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import { Link } from "@/i18n/navigation";
import { caseStudyTitles } from "./case-study-titles";
import styles from "./portfolio-layout.module.css";

export function AiEngineeringSection() {
  const { aiEngineering, projects } = usePortfolio();
  const t = useTranslations("Employer");
  const format = useFormatter();
  const titles = caseStudyTitles(projects);
  return (
    <section
      className={styles.section}
      id="ai-engineering"
      aria-labelledby="ai-engineering-title"
    >
      <div className={styles.shell}>
        <h2 className={styles.heading} id="ai-engineering-title">
          {aiEngineering.title}
        </h2>
        <p className={styles.description}>
          <EmphasizedText text={aiEngineering.intro} />
        </p>
        <ol className={styles.steps}>
          {aiEngineering.steps.map((step, index) => (
            <li className={styles.card} key={step.id}>
              <span className={styles.stepIndex} aria-hidden="true">
                {format.number(index + 1, {
                  minimumIntegerDigits: 2,
                  useGrouping: false,
                })}
              </span>
              <h3>{step.title}</h3>
              <p className={styles.body}>{step.text}</p>
            </li>
          ))}
        </ol>
        <h3 className={styles.subheading} id="ai-engineering-proof-title">
          {aiEngineering.proofTitle}
        </h3>
        <ul
          className={styles.proof}
          aria-labelledby="ai-engineering-proof-title"
        >
          {aiEngineering.proof.map((item) => {
            const title = titles.get(item.href);
            return (
              <li key={item.id}>
                <p className={styles.body}>{item.text}</p>
                {title ? (
                  <Link className={styles.link} href={item.href}>
                    {t("caseStudy")}: {title}
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
