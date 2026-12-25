import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "fa", "de"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeDetection: true,
  // The cookie only remembers a language choice. SameSite=Lax keeps it out of
  // cross-site subrequests; Secure is production-only because browsers drop
  // Secure cookies on plain-HTTP development hosts other than localhost.
  localeCookie: {
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  },
});

export type AppLocale = (typeof routing.locales)[number];

export const localeDirections: Record<AppLocale, "ltr" | "rtl"> = {
  en: "ltr",
  fa: "rtl",
  de: "ltr",
};

export function getLocaleDirection(locale: AppLocale): "ltr" | "rtl" {
  return localeDirections[locale];
}
