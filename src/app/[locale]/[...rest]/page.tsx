import { notFound } from "next/navigation";

/** Any unknown path inside a locale renders `[locale]/not-found.tsx`. */
export default function CatchAllPage() {
  notFound();
}
