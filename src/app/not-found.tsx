import type { Metadata } from "next";
import Link from "next/link";
import { routeStateClassNames as styles } from "@/app/route-state.class-names";
import { routing } from "@/i18n/routing";
import common from "@/messages/en/common.json";
import { getSeoMessages } from "@/lib/seo/catalog";
import { getSiteFacts } from "@/lib/seo/facts";
import { site } from "@/lib/site";

/*
 * Reached only by a path outside every locale (a missing file such as
 * /nothing.png): the locale layout rejects it before it renders, so this page
 * brings its own document. It is English because no locale is known, and it
 * has no site header because the header needs the locale's catalog.
 */
const locale = routing.defaultLocale;
const { notFound } = getSeoMessages(locale);
const { Routes: routes } = common;

export const metadata: Metadata = {
  title: `${notFound.title} | ${getSiteFacts(locale).name}`,
  description: notFound.description,
  robots: { index: false, follow: true },
};

export default function RootNotFound() {
  return (
    <html
      lang={locale}
      dir="ltr"
      data-theme={site.defaultTheme}
      data-scroll-behavior="smooth"
    >
      <body>
        <a className="skip-link" href="#main-content">
          {routes.skipMain}
        </a>
        <main className={styles.message} id="main-content" tabIndex={-1}>
          <p className={styles.eyebrow}>{routes.notFoundEyebrow}</p>
          <h1 className={styles.title}>{routes.notFoundTitle}</h1>
          <p className={styles.description}>{notFound.description}</p>
          <div className={styles.actions}>
            <Link className={styles.primary} href="/">
              {routes.notFoundReturn}
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
