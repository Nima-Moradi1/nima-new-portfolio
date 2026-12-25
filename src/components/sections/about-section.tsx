import Image from "next/image";
import { useTranslations } from "next-intl";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import { usePortfolio } from "@/content/use-portfolio";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/reveal-props";
import styles from "./about-section.module.css";
import shared from "./section.module.css";

/**
 * About: the portrait and a small facts list on one side; the two paragraphs
 * and the three working principles on the other.
 */
export function AboutSection() {
  const { about, education, identity } = usePortfolio();
  const t = useTranslations("Employer");
  const ui = useTranslations("Ui.about");

  return (
    <section
      className={shared.section}
      id="about"
      aria-labelledby="about-title"
    >
      <div className={cn(shared.shell, styles.grid)}>
        <div className={styles.aside} {...reveal()}>
          <Image
            className={styles.portrait}
            src="/assets/nima-moradirad-portrait.webp"
            alt={ui("portraitAlt")}
            width={640}
            height={640}
          />
          <dl className={styles.facts} aria-label={ui("facts")}>
            <div>
              <dt className={shared.label}>{t("education")}</dt>
              <dd>
                {education.title}
                <br />
                <bdi>{education.institution}</bdi>
              </dd>
            </div>
            <div>
              <dt className={shared.label}>{t("languages")}</dt>
              {education.languages.map((language) => (
                <dd key={language}>{language}</dd>
              ))}
            </div>
            <div>
              <dt className={shared.label}>{ui("location")}</dt>
              <dd>{identity.availability}</dd>
            </div>
          </dl>
        </div>
        <div className={styles.main}>
          <div {...reveal()}>
            <h2 className={shared.heading} id="about-title">
              {t("about")}
            </h2>
            {about.paragraphs.map((paragraph) => (
              <p className={cn(shared.copy, styles.paragraph)} key={paragraph}>
                <EmphasizedText text={paragraph} />
              </p>
            ))}
          </div>
          <div className={styles.principles} {...reveal()}>
            <h3 className={styles.principlesTitle} id="principles-title">
              {t("principles")}
            </h3>
            <ul
              className={styles.principleList}
              aria-labelledby="principles-title"
            >
              {about.principles.map((principle) => (
                <li className={styles.principle} key={principle.id}>
                  <h4 className={styles.principleTitle}>{principle.title}</h4>
                  <p className={shared.copy}>{principle.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
