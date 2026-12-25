import type { Metadata } from "next";
import Link from "next/link";
import { routeStateClassNames as styles } from "@/app/route-state.class-names";
import { routing } from "@/i18n/routing";
import { getSeoMessages } from "@/lib/seo/catalog";
import { getSiteFacts } from "@/lib/seo/facts";
import { site } from "@/lib/site";

/*
 * Reached only by a path outside every locale (a missing file such as
 * /nothing.png): the locale layout rejects it before it renders, so this page
 * brings its own document. It is English because no locale is known.
 */
const locale = routing.defaultLocale;
const { notFound } = getSeoMessages(locale);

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
        <main className={styles.message}>
          <p className={styles.eyebrow}>404 · No signal here</p>
          <h1 className={styles.title}>
            This coordinate is outside the known system.
          </h1>
          <Link className={styles.link} href="/">
            Return to the portfolio
          </Link>
        </main>
      </body>
    </html>
  );
}
