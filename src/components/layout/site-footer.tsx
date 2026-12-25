import { ArrowUp, ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePortfolio } from "@/content/use-portfolio";
import shared from "@/components/sections/section.module.css";
import styles from "./site-footer.module.css";

/** Name and year, the contact links and the way back to the top. */
export function SiteFooter() {
  const { identity, socialLinks } = usePortfolio();
  const t = useTranslations("Footer");
  const employer = useTranslations("Employer");
  const ui = useTranslations("Ui.footer");
  const a11y = useTranslations("A11y");

  return (
    <footer className={styles.footer}>
      <div className={`${shared.shell} ${styles.inner}`}>
        <p className={styles.copyright}>
          <span>© {new Date().getFullYear()}</span>
          <span translate="no">{identity.name}</span>
        </p>
        <nav aria-label={ui("links")}>
          <ul className={styles.links}>
            <li>
              <a href={`mailto:${identity.email}`}>{employer("email")}</a>
            </li>
            {socialLinks.map((link) => (
              <li key={link.id}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${link.label} (${a11y("externalSuffix")})`}
                >
                  <span translate="no">{link.label}</span>
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </li>
            ))}
            <li>
              <a href="#top">
                {t("backToTop")}
                <ArrowUp aria-hidden="true" />
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
