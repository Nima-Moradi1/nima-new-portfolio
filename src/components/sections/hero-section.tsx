import { ArrowRight, Download, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { HeroStudio } from "@/components/three/hero-studio";
import { Button } from "@/components/ui/button";
import { RESUME_DOWNLOAD_NAME } from "@/content/resume";
import { usePortfolio } from "@/content/use-portfolio";
import { cn } from "@/lib/cn";
import styles from "./hero-section.module.css";
import shared from "./section.module.css";

/**
 * The hero: availability, one heading (name, then role), one lead and exactly
 * two actions, with the 3D studio on the other side. Nothing here animates in,
 * so the largest paint is never held back by an opacity transition.
 */
export function HeroSection() {
  const { identity } = usePortfolio();
  const t = useTranslations("Employer");

  return (
    <section className={styles.hero} id="top" aria-labelledby="hero-title">
      <div className={cn(shared.shell, styles.grid)}>
        <div className={styles.copy}>
          <p className={styles.availability}>
            <MapPin aria-hidden="true" />
            {identity.availability}
          </p>
          {/* One heading for people and search engines: name, then role. */}
          <h1 className={styles.title} id="hero-title">
            <span className={styles.name} translate="no">
              {identity.name}
            </span>{" "}
            <span className={styles.role}>{identity.role}</span>
          </h1>
          <p className={styles.lead}>{identity.positioning}</p>
          <div className={styles.actions}>
            <Button asChild>
              <a href="#work">
                {t("viewWork")}
                <ArrowRight aria-hidden="true" className="rtl:-scale-x-100" />
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={identity.resumeUrl} download={RESUME_DOWNLOAD_NAME}>
                <Download aria-hidden="true" />
                {t("resume")}
              </a>
            </Button>
          </div>
        </div>
        <div className={styles.art}>
          <HeroStudio />
        </div>
      </div>
    </section>
  );
}
