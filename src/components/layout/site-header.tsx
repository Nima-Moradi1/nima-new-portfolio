import Image from "next/image";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { LocaleSwitcher } from "@/components/i18n/locale-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { RESUME_DOWNLOAD_NAME } from "@/content/resume";
import { usePortfolio } from "@/content/use-portfolio";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { MobileMenu } from "./mobile-menu";
import { ScrollEffects } from "./scroll-effects";
import styles from "./site-header.module.css";

/**
 * The site chrome: one fixed line at every width. It is a Server Component;
 * the theme toggle, the locale menu, the mobile sheet and the scroll effects
 * are its only client islands.
 */
export function SiteHeader() {
  const { identity, navigation } = usePortfolio();
  const t = useTranslations("Employer");
  const nav = useTranslations("Navigation");
  const themeLabels = { toLight: t("themeLight"), toDark: t("themeDark") };

  return (
    <header className={styles.header}>
      {/* First child: the scroll progress bar. Decorative, so hidden from AT. */}
      <div
        className={styles.progress}
        data-scroll-progress=""
        aria-hidden="true"
      />
      <div className={styles.inner}>
        <Link href="/#top" className={styles.brand}>
          <Image
            src="/assets/nima-moradirad-avatar.webp"
            alt=""
            width={36}
            height={36}
            className={styles.avatar}
          />
          <span className={styles.identity}>
            <span className={styles.name} translate="no">
              {identity.name}
            </span>
            <span className={styles.role}>{identity.shortRole}</span>
          </span>
        </Link>
        <nav className={styles.desktop} aria-label={nav("primaryLabel")}>
          <ul>
            {navigation.map((item) => (
              <li key={item.id}>
                <Link href={item.href} data-section-link={item.id}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.actions}>
          <a
            className={cn(buttonVariants({ variant: "outline" }), styles.resume)}
            href={identity.resumeUrl}
            download={RESUME_DOWNLOAD_NAME}
            aria-label={t("resume")}
          >
            <Download aria-hidden="true" />
            <span className={styles.resumeFull}>{t("resume")}</span>
            <span className={styles.resumeShort}>{t("resumeShort")}</span>
          </a>
          <ThemeToggle className={styles.theme} labels={themeLabels} />
          <LocaleSwitcher />
          <MobileMenu
            className={styles.menu}
            contentClassName={styles.sheet}
            titleClassName={styles.sheetTitle}
            labels={{
              open: t("menu"),
              close: nav("close"),
              title: t("menu"),
            }}
          >
            <nav className={styles.sheetNav} aria-label={nav("primaryLabel")}>
              <ul>
                {navigation.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} data-section-link={item.id}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className={styles.sheetActions}>
              <a
                className={buttonVariants({ variant: "default" })}
                href={identity.resumeUrl}
                download={RESUME_DOWNLOAD_NAME}
              >
                <Download aria-hidden="true" />
                {t("resume")}
              </a>
              <ThemeToggle labels={themeLabels} showLabel />
            </div>
          </MobileMenu>
        </div>
      </div>
      <ScrollEffects />
    </header>
  );
}
