import { useTranslations } from "next-intl";
import { usePortfolio } from "@/content/use-portfolio";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import styles from "./portfolio-layout.module.css";

export function AboutSection() {
  const { about, education, identity } = usePortfolio();
  const t = useTranslations("Employer");
  return (
    <section
      className={styles.section}
      id="about"
      aria-labelledby="about-title"
    >
      <div className={`${styles.shell} ${styles.about}`}>
        <div>
          <h2 className={styles.heading} id="about-title">
            {t("about")}
          </h2>
          {about.paragraphs.map((paragraph) => (
            <p className={styles.description} key={paragraph}>
              <EmphasizedText text={paragraph} />
            </p>
          ))}
          <p className={styles.body}>{identity.availability}</p>
        </div>
        <div className={styles.aboutDetails}>
          <div>
            <h3>{t("education")}</h3>
            <p className={styles.body}>{education.title}</p>
            <p className={styles.body}>
              <bdi>{education.institution}</bdi>
            </p>
          </div>
          <div>
            <h3>{t("languages")}</h3>
            <ul>
              {education.languages.map((language) => (
                <li className={styles.body} key={language}>
                  {language}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className={styles.shell}>
        <h3 className={styles.subheading} id="principles-title">
          {t("principles")}
        </h3>
        <ul className={styles.principles} aria-labelledby="principles-title">
          {about.principles.map((principle) => (
            <li className={styles.card} key={principle.id}>
              <h4>{principle.title}</h4>
              <p className={styles.body}>{principle.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
