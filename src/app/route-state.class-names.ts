import { buttonVariants } from "@/components/ui/button";

/*
 * Class map of the 404 and error pages (src/app/not-found.tsx,
 * src/app/[locale]/not-found.tsx, src/app/[locale]/error.tsx).
 *
 * They share the rhythm of the inner pages: a start-aligned column at the
 * reading measure, the page-title step of the type scale (the size of a
 * case-study h1), token colours only and the site's own buttons. The focus
 * outline comes from globals.css. The block padding is symmetrical, so the
 * message stays centred with or without the fixed site header above it.
 */
export const routeStateClassNames = {
  message:
    "route-message mx-auto grid min-h-svh w-full max-w-[calc(44rem+2*var(--gutter))] content-center justify-items-start gap-4 px-(--gutter) py-[calc(var(--header-height)+2rem)] text-start text-foreground",
  eyebrow:
    "font-mono text-(length:--text-micro) leading-normal tracking-[0.04em] text-muted-foreground",
  title:
    "max-w-[20ch] text-(length:--text-title) leading-(--leading-heading) [font-weight:var(--weight-display)] tracking-(--tracking-heading) text-balance wrap-break-word",
  description:
    "max-w-[52ch] text-(length:--text-body) leading-(--leading-body) text-muted-bright text-pretty",
  /** Row of actions under the message. */
  actions: "mt-2 flex flex-wrap items-center gap-3",
  /** The ONE primary action of the page: back to the home page. */
  primary: buttonVariants({ variant: "default" }),
  /** A quieter action beside it, for example "Reconnect" on the error page. */
  secondary: buttonVariants({ variant: "outline" }),
} as const;
