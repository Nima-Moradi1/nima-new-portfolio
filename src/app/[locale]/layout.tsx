import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { getLocaleDirection, routing } from "@/i18n/routing";
import { fontPreloadUrls } from "@/lib/seo/font-preload";
import { siteMetadata, siteViewport } from "@/lib/seo/metadata";
import { site } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

/*
 * IRANYekanX, the Persian face. next/font writes the three @font-face rules
 * and a fallback face whose metrics are adjusted to match, so the swap from
 * the fallback does not move the layout. The stylesheet reads the family
 * through --font-iran-yekan in every locale (Persian words also appear on the
 * English and German pages), so the class is always set.
 *
 * preload is off on purpose: next/font decides preloading per layout file,
 * not per locale, so turning it on would make the English and German pages
 * download Persian font files they barely use. The Persian pages get their
 * own preload links from `fontPreloadUrls` below.
 */
const iranYekan = localFont({
  src: [
    {
      path: "../../assets/fonts/iran-yekan/IRANYekanX-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../assets/fonts/iran-yekan/IRANYekanX-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../assets/fonts/iran-yekan/IRANYekanX-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-iran-yekan",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
  fallback: ["Tahoma", "Arial", "sans-serif"],
});

const themeInitScript = `(() => {
  try {
    const stored = window.localStorage.getItem("nima-portfolio-theme");
    const theme = stored === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  } catch {}
})();`;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

/**
 * Site-wide metadata. It is also the metadata of the home page, which adds
 * nothing of its own; case studies and the 404 page override their fields.
 */
export async function generateMetadata({
  params,
}: Omit<LocaleLayoutProps, "children">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return siteMetadata(locale);
}

export const viewport = siteViewport;

/** Namespaces that only the server reads: metadata, JSON-LD and the FAQ. */
const SERVER_ONLY_NAMESPACES = new Set(["Seo", "Metadata"]);

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);
  const messages = await getMessages({ locale });
  const clientMessages = Object.fromEntries(
    Object.entries(messages).filter(
      ([namespace]) => !SERVER_ONLY_NAMESPACES.has(namespace),
    ),
  );

  return (
    <html
      lang={locale}
      dir={getLocaleDirection(locale)}
      data-locale={locale}
      data-theme={site.defaultTheme}
      // Next.js keeps smooth scrolling out of route changes only when the
      // root element opts in with this attribute.
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${iranYekan.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {fontPreloadUrls(locale).map((href) => (
          <link
            key={href}
            rel="preload"
            as="font"
            type="font/woff2"
            href={href}
            // Font requests are anonymous CORS requests even on the same
            // origin; without this the preloaded file is fetched twice.
            crossOrigin="anonymous"
          />
        ))}
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={clientMessages}>
          <ThemeProvider>
            {children}
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
