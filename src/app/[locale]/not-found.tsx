import type { Metadata } from "next";
import { hasLocale, useLocale, useTranslations } from "next-intl";
import { routeStateClassNames as styles } from "@/app/route-state.class-names";
import { SiteHeader } from "@/components/layout/site-header";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getSeoMessages } from "@/lib/seo/catalog";
import { notFoundMetadata } from "@/lib/seo/metadata";

/**
 * Next.js reads the metadata of a not-found file when it renders one, so the
 * 404 page gets its own title and a noindex directive, and drops the
 * canonical and the share cards it would inherit from the layout.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale?: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return notFoundMetadata(
    hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
  );
}

/**
 * The 404 page of a known locale. It keeps the site header, so a visitor who
 * followed a dead link still has the navigation, the language menu and the
 * theme toggle, and it offers one primary action: back to the home page.
 */
export default function NotFound() {
  const t = useTranslations("Routes");
  // The plain sentence under the title is the one the page already publishes
  // as its meta description.
  const { notFound } = getSeoMessages(useLocale());

  return (
    <>
      <a className="skip-link" href="#main-content">
        {t("skipMain")}
      </a>
      <SiteHeader />
      <main className={styles.message} id="main-content" tabIndex={-1}>
        <p className={styles.eyebrow}>{t("notFoundEyebrow")}</p>
        <h1 className={styles.title}>{t("notFoundTitle")}</h1>
        <p className={styles.description}>{notFound.description}</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/">
            {t("notFoundReturn")}
          </Link>
        </div>
      </main>
    </>
  );
}
