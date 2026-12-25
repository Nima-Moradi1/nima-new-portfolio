import type { CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import { usePortfolio } from "@/content/use-portfolio";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/reveal-props";
import styles from "./ai-engineering-section.module.css";
import { caseStudyTitles } from "./case-study-titles";
import shared from "./section.module.css";

/**
 * How the work gets built: four steps on one connected line that fills as the
 * section scrolls into view, then the results the method delivered. The step
 * number in each node repeats the list order, so it is hidden from
 * assistive technology.
 */
export function AiEngineeringSection() {
  const { aiEngineering, projects } = usePortfolio();
  const t = useTranslations("Employer");
  const format = useFormatter();
  const titles = caseStudyTitles(projects);

  return (
    <section
      className={cn(shared.section, shared.band)}
      id="ai-engineering"
      aria-labelledby="ai-engineering-title"
    >
      <div className={shared.shell}>
        <div className={shared.head} {...reveal()}>
          <h2 className={shared.heading} id="ai-engineering-title">
            {aiEngineering.title}
          </h2>
          <p className={shared.lede}>
            <EmphasizedText text={aiEngineering.intro} />
          </p>
        </div>
        <ol className={styles.flow}>
          {aiEngineering.steps.map((step, index) => (
            <li
              className={styles.step}
              key={step.id}
              style={{ "--step": index } as CSSProperties}
            >
              <span className={styles.node} aria-hidden="true">
                {format.number(index + 1)}
              </span>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={shared.copy}>{step.text}</p>
            </li>
          ))}
        </ol>
        <div className={styles.proof} {...reveal()}>
          <h3 className={styles.proofTitle} id="ai-engineering-proof-title">
            {aiEngineering.proofTitle}
          </h3>
          <ul
            className={styles.proofList}
            aria-labelledby="ai-engineering-proof-title"
          >
            {aiEngineering.proof.map((item) => {
              const title = titles.get(item.href);
              return (
                <li className={styles.proofItem} key={item.id}>
                  <p className={styles.proofText}>{item.text}</p>
                  {title ? (
                    <Link className="text-link" href={item.href}>
                      {t("caseStudy")}: {title}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
