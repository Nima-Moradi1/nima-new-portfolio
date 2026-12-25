import { routing } from "@/i18n/routing";
import { createManifest, manifestResponse } from "@/lib/create-manifest";

export const dynamic = "force-static";

export function GET() {
  return manifestResponse(createManifest(routing.defaultLocale));
}
