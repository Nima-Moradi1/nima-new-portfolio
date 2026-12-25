import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Pages only. Everything with a dot is a file and never reaches the locale
  // router: public assets, /llms.txt, /llms-full.txt, the Markdown mirrors at
  // /projects/<slug>.md and the share cards at /og/<card>.png.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
