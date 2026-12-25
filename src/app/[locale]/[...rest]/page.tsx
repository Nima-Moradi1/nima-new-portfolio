import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { notFoundMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ locale: string }> };

/**
 * `not-found.tsx` cannot export metadata, so the catch-all route that renders
 * it carries the 404 title and the noindex directive.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return notFoundMetadata(
    hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
  );
}

export default function CatchAllPage() {
  notFound();
}
