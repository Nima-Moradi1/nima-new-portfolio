"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { routeStateClassNames as styles } from "@/app/route-state.class-names";
import { Link } from "@/i18n/navigation";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("Routes");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <a className="skip-link" href="#main-content">
        {t("skipMain")}
      </a>
      <main className={styles.message} id="main-content" tabIndex={-1}>
        <p className={styles.eyebrow}>{t("errorEyebrow")}</p>
        <h1 className={styles.title}>{t("errorTitle")}</h1>
        <p className={styles.description}>{t("errorDescription")}</p>
        <div className={styles.actions}>
          {/* The way out that always works is the primary action. */}
          <Link className={styles.primary} href="/">
            {t("notFoundReturn")}
          </Link>
          <button className={styles.secondary} type="button" onClick={reset}>
            {t("errorRetry")}
          </button>
        </div>
      </main>
    </>
  );
}
