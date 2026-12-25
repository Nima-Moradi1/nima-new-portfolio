import type { Metadata } from "next";
import { hasLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { routeStateClassNames as styles } from "@/app/route-state.class-names";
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

export default function NotFound() {
  const t = useTranslations("Routes");

  return (
    <main className={styles.message}>
      <p className={styles.eyebrow}>{t("notFoundEyebrow")}</p>
      <h1 className={styles.title}>{t("notFoundTitle")}</h1>
      <Link className={styles.link} href="/">
        {t("notFoundReturn")}
      </Link>
    </main>
  );
}
