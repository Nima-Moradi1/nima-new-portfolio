import type { ProjectSlug } from "@/content/project-evidence";

/**
 * How each case study is described to search engines. These are modelling
 * choices, not copy: every visible fact still comes from the catalogs.
 *
 * - `SoftwareApplication` and `WebSite` only for products that are public.
 *   Confidential, internal and pre-release work is a `CreativeWork`, so the
 *   structured data never claims a product that nobody can open.
 * - `creator` only where the owner built the work alone; `contributor` where
 *   it is a team product.
 */
export type WorkSchema = {
  type: "SoftwareApplication" | "WebSite" | "CreativeWork";
  credit: "creator" | "contributor";
  applicationCategory?: string;
  operatingSystem?: string;
  /** Languages of the public product, as BCP 47 codes. */
  productLanguages?: string[];
};

export const workSchemas: Record<ProjectSlug, WorkSchema> = {
  hesabo: {
    type: "SoftwareApplication",
    credit: "contributor",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web, Android",
    productLanguages: ["fa"],
  },
  robook: {
    type: "SoftwareApplication",
    credit: "contributor",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web, Android",
    productLanguages: ["fa"],
  },
  boof: { type: "CreativeWork", credit: "contributor" },
  "telsi-erp": { type: "CreativeWork", credit: "contributor" },
  "telsi-app": { type: "CreativeWork", credit: "contributor" },
  zino: {
    type: "WebSite",
    credit: "contributor",
    productLanguages: ["fa"],
  },
  "pts-guard": {
    type: "WebSite",
    credit: "creator",
    productLanguages: ["fa", "en"],
  },
  "3d-online-shop": { type: "CreativeWork", credit: "creator" },
  "moradi-gallery": { type: "CreativeWork", credit: "creator" },
};

/**
 * Experience entries that are current employers (`worksFor`). The unit tests
 * check that each id exists and that its period is still open.
 */
export const currentEmployerIds = ["hesabo", "telsi"] as const;
