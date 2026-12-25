import { findCaseStudy, type ProjectSlug } from "@/content/project-evidence";
import type { AppLocale } from "@/i18n/routing";
import { CONTENT_UPDATED, site } from "@/lib/site";
import { getPortfolio, getSeoMessages, plainText } from "./catalog";
import { getFaq, getSiteFacts } from "./facts";
import { clipDescription } from "./metadata";
import { currentEmployerIds, workSchemas } from "./project-schema";
import { absoluteUrl, caseStudyUrl, homeUrl, schemaIds } from "./urls";

export type JsonLdValue =
  | string
  | number
  | boolean
  | JsonLdNode
  | readonly JsonLdValue[];

export type JsonLdNode = { readonly [key: string]: JsonLdValue | undefined };

export type JsonLdGraph = {
  "@context": "https://schema.org";
  "@graph": JsonLdNode[];
};

const ref = (id: string): JsonLdNode => ({ "@id": id });

function graph(nodes: JsonLdNode[]): JsonLdGraph {
  return { "@context": "https://schema.org", "@graph": nodes };
}

/** `<` can end a script element early, so it never reaches the HTML as-is. */
export function serializeJsonLd(value: JsonLdGraph): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function websiteNode(locale: AppLocale): JsonLdNode {
  const facts = getSiteFacts(locale);
  return {
    "@type": "WebSite",
    "@id": schemaIds.website,
    url: absoluteUrl("/"),
    name: facts.siteName,
    alternateName: facts.alternateName,
    description: facts.description,
    inLanguage: [...site.locales],
    publisher: ref(schemaIds.person),
  };
}

function employerNodes(locale: AppLocale): JsonLdNode[] {
  const { experience } = getPortfolio(locale);
  return currentEmployerIds.flatMap((id) => {
    const role = experience.find((item) => item.id === id);
    if (!role) return [];
    return [
      {
        "@type": "Organization",
        "@id": schemaIds.organization(id),
        name: role.company,
        url: role.companyUrl,
        description: role.summary ? plainText(role.summary) : undefined,
      },
    ];
  });
}

function resumeNode(locale: AppLocale): JsonLdNode {
  const { resume } = getSiteFacts(locale);
  return {
    "@type": "DigitalDocument",
    "@id": schemaIds.resume,
    name: resume.title,
    url: resume.url,
    encodingFormat: "application/pdf",
    inLanguage: site.resumeLanguage,
    dateModified: CONTENT_UPDATED,
    author: ref(schemaIds.person),
    about: ref(schemaIds.person),
  };
}

function personNode(locale: AppLocale): JsonLdNode {
  const facts = getSiteFacts(locale);
  const { capabilities } = getPortfolio(locale);
  const skills = [...new Set(capabilities.flatMap((group) => group.skills))];

  return {
    "@type": "Person",
    "@id": schemaIds.person,
    name: facts.name,
    alternateName: facts.alternateName,
    jobTitle: facts.role,
    description: facts.description,
    url: homeUrl(locale),
    image: {
      "@type": "ImageObject",
      url: facts.portraitUrl,
      width: site.portrait.size,
      height: site.portrait.size,
    },
    email: facts.email,
    sameAs: facts.sameAs,
    address: {
      "@type": "PostalAddress",
      addressLocality: site.location.locality,
      addressCountry: site.location.countryCode,
    },
    worksFor: currentEmployerIds.map((id) => ref(schemaIds.organization(id))),
    alumniOf: {
      "@type": "CollegeOrUniversity",
      "@id": schemaIds.university,
      name: facts.education.institution,
    },
    knowsAbout: [...capabilities.map((group) => group.title), ...skills],
    knowsLanguage: [...site.spokenLanguages],
    hasOccupation: {
      "@type": "Occupation",
      name: facts.role,
      description: facts.shortRole,
      occupationLocation: {
        "@type": "City",
        name: site.location.locality,
      },
      skills: skills.join(", "),
    },
    // The ProfilePage names this node as its `mainEntity`; the reverse link
    // is left out so the graph of a case study never points at a node that
    // only the home page defines.
    subjectOf: ref(schemaIds.resume),
  };
}

/** Site-wide entities that every page graph carries. */
function identityNodes(locale: AppLocale): JsonLdNode[] {
  return [
    websiteNode(locale),
    personNode(locale),
    ...employerNodes(locale),
    resumeNode(locale),
  ];
}

function faqNode(locale: AppLocale): JsonLdNode {
  return {
    "@type": "FAQPage",
    "@id": schemaIds.faq(locale),
    url: homeUrl(locale),
    inLanguage: locale,
    isPartOf: ref(schemaIds.website),
    about: ref(schemaIds.person),
    mainEntity: getFaq(locale).items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

function projectListNode(locale: AppLocale): JsonLdNode {
  const { projects } = getPortfolio(locale);
  return {
    "@type": "ItemList",
    "@id": schemaIds.projectList(locale),
    numberOfItems: projects.length,
    itemListElement: projects.map((project, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: project.title,
      description: clipDescription(project.summary),
      // Card-only projects have no case study; they point at their public site.
      url: project.href
        ? absoluteUrl(
            locale === site.defaultLocale
              ? project.href
              : `/${locale}${project.href}`,
          )
        : project.links[0]?.href,
    })),
  };
}

/**
 * The single graph of the home page. The FAQ node is part of it because the
 * component that renders this graph is the one that shows the answers.
 */
export function homeGraph(locale: AppLocale): JsonLdGraph {
  const facts = getSiteFacts(locale);
  return graph([
    ...identityNodes(locale),
    {
      "@type": "ProfilePage",
      "@id": schemaIds.profilePage(locale),
      url: homeUrl(locale),
      name: facts.title,
      description: facts.description,
      inLanguage: locale,
      isPartOf: ref(schemaIds.website),
      about: ref(schemaIds.person),
      mainEntity: ref(schemaIds.person),
      primaryImageOfPage: facts.portraitUrl,
      dateModified: CONTENT_UPDATED,
      hasPart: [
        ref(schemaIds.projectList(locale)),
        ref(schemaIds.faq(locale)),
      ],
    },
    projectListNode(locale),
    faqNode(locale),
  ]);
}

/** The single graph of a case-study page. */
export function caseStudyGraph(
  slug: ProjectSlug,
  locale: AppLocale,
): JsonLdGraph {
  const portfolio = getPortfolio(locale);
  const project = findCaseStudy(portfolio.projects, slug);
  const schema = workSchemas[slug];
  const url = caseStudyUrl(locale, slug);
  const cover = absoluteUrl(project.image);
  const description = clipDescription(project.summary);
  const workLabel =
    portfolio.navigation.find((item) => item.id === "work")?.label ??
    project.category;
  const [publicUrl, ...otherUrls] = project.links.map((link) => link.href);
  const isProduct = schema.type !== "CreativeWork";

  return graph([
    ...identityNodes(locale),
    {
      "@type": "WebPage",
      "@id": schemaIds.webPage(locale, slug),
      url,
      name: project.caseStudy.title,
      description,
      inLanguage: locale,
      isPartOf: ref(schemaIds.website),
      author: ref(schemaIds.person),
      breadcrumb: ref(schemaIds.breadcrumb(locale, slug)),
      mainEntity: ref(schemaIds.work(locale, slug)),
      primaryImageOfPage: cover,
      dateModified: CONTENT_UPDATED,
    },
    {
      "@type": "BreadcrumbList",
      "@id": schemaIds.breadcrumb(locale, slug),
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: getSeoMessages(locale).breadcrumb.home,
          item: homeUrl(locale),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: workLabel,
          item: `${homeUrl(locale)}#work`,
        },
        { "@type": "ListItem", position: 3, name: project.title, item: url },
      ],
    },
    {
      "@type": schema.type,
      "@id": schemaIds.work(locale, slug),
      name: project.title,
      headline: isProduct ? undefined : project.caseStudy.title,
      description,
      // A public product points at itself; a write-up points at this page.
      url: isProduct && publicUrl ? publicUrl : url,
      sameAs: isProduct ? otherUrls : project.links.map((link) => link.href),
      mainEntityOfPage: ref(schemaIds.webPage(locale, slug)),
      image: cover,
      keywords: project.technologies.join(", "),
      inLanguage: schema.productLanguages ?? locale,
      applicationCategory: schema.applicationCategory,
      operatingSystem: schema.operatingSystem,
      dateModified: CONTENT_UPDATED,
      author: isProduct ? undefined : ref(schemaIds.person),
      [schema.credit]: ref(schemaIds.person),
    },
  ]);
}
