import { ArrowUpRight, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { usePortfolio } from "@/content/use-portfolio";
import { reveal } from "@/lib/reveal-props";
import styles from "./contact-section.module.css";
import shared from "./section.module.css";

/**
 * Contact: one closing sentence, the email as the primary action, then the
 * two profiles. There is no form; the address opens the visitor's mail app.
 */
export function ContactSection() {
  const { identity, socialLinks } = usePortfolio();
  const t = useTranslations("Employer");
  const a11y = useTranslations("A11y");

  return (
    <section
      className={`${shared.section} ${styles.contact}`}
      id="contact"
      aria-labelledby="contact-title"
    >
      <div className={shared.shell} {...reveal()}>
        <h2 className={shared.heading} id="contact-title">
          {t("contact")}
        </h2>
        <p className={`${shared.lede} ${styles.statement}`}>
          {t("contactCopy")}
        </p>
        <address className={styles.actions}>
          <Button asChild>
            <a
              href={`mailto:${identity.email}`}
              aria-label={`${t("email")}: ${identity.email}`}
            >
              <Mail aria-hidden="true" />
              <bdi dir="ltr" translate="no">
                {identity.email}
              </bdi>
            </a>
          </Button>
          {socialLinks.map((link) => (
            <Button asChild variant="outline" key={link.id}>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${link.label} (${a11y("externalSuffix")})`}
              >
                <span translate="no">{link.label}</span>
                <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" />
              </a>
            </Button>
          ))}
        </address>
      </div>
    </section>
  );
}
