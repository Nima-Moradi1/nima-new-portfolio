import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { RESUME_DOWNLOAD_NAME } from "@/content/resume";
import { usePortfolio } from "@/content/use-portfolio";
import { HeroStudio } from "@/components/three/hero-studio";
import { Button } from "@/components/ui/button";
import styles from "./portfolio-layout.module.css";
import { EmphasizedText } from "@/components/ui/emphasized-text";

export function HeroSection() {
  const { identity } = usePortfolio();
  const t = useTranslations("Employer");
  return (
    <section className={styles.hero} id="top" aria-labelledby="hero-title">
      <div className={`${styles.shell} ${styles.heroGrid}`}>
        <div>
          {/* One heading for people and search engines: name, then role. */}
          <h1 className={styles.heroTitle} id="hero-title">
            <span className={styles.heroName}>{identity.name}</span>{" "}
            <span className={styles.heroRole}>{identity.role}</span>
          </h1>
          <p className={styles.heroLead}>{identity.positioning}</p>
          <p className={styles.heroIntro}>
            <EmphasizedText text={identity.intro} />
          </p>
          <div className={styles.actions}>
            <Button asChild className={styles.action}>
              <a href="#work">
                {t("viewWork")}
                <ArrowRight
                  data-icon="inline-end"
                  className="rtl:rotate-180"
                  aria-hidden="true"
                />
              </a>
            </Button>
            <Button asChild variant="outline" className={styles.action}>
              <a href={identity.resumeUrl} download={RESUME_DOWNLOAD_NAME}>
                {t("resume")}
              </a>
            </Button>
          </div>
        </div>
        <div className={styles.heroArt}>
          <HeroStudio />
        </div>
      </div>
    </section>
  );
}
