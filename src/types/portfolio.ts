export type LinkItem = {
  id: string;
  label: string;
  href: string;
};

export type ExperienceItem = {
  id: string;
  period: string;
  role: string;
  /** Company name only; the place lives in `location`. */
  company: string;
  location?: string;
  /** Public company site. Rendered as an external link on the company name. */
  companyUrl?: string;
  /** One sentence on what the company is. Omitted when the role needs none. */
  summary?: string;
  highlights: string[];
  technologies: string[];
};

/**
 * Disclosure level of a project. The value is identical in every locale; the
 * visible label comes from `Employer.badges.*` in the common catalog.
 */
export type ProjectBadge = "confidential" | "internal" | "pre-release";

export type ProjectImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
};

export type CaseStudy = {
  title: string;
  /** Caption of the cover figure. */
  caption: string;
  sections: Array<{ title: string; paragraphs: string[] }>;
  gallery?: ProjectImage[];
};

export type ProjectItem = {
  id: string;
  title: string;
  category: string;
  /** Role line, for example "Lead Frontend Engineer". */
  role?: string;
  /** Period of that role on this project, for example "Dec 2026 – Present". */
  period?: string;
  summary: string;
  /** Cover image. It is also the social-share image of the case study. */
  image: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  technologies: string[];
  impact: string[];
  /** Public destinations only. Confidential, internal and pre-release work has none. */
  links: LinkItem[];
  /** Internal case-study path, `/projects/<slug>`. Absent for card-only projects. */
  href?: string;
  featured: boolean;
  badge?: ProjectBadge;
  /** Free-text status chip for projects without a badge (the MVP note). */
  status?: string;
  /** One or two sentences that explain the badge or status. */
  statusNote?: string;
  caseStudy?: CaseStudy;
};

export type CapabilityGroup = {
  id: string;
  title: string;
  /** Only read by the retired capability timeline; live content omits it. */
  label?: string;
  description: string;
  skills: string[];
  evidenceHref?: string;
};

export type AiEngineering = {
  title: string;
  intro: string;
  steps: Array<{ id: string; title: string; text: string }>;
  proofTitle: string;
  /** Results that back the method, each tied to a public case study. */
  proof: Array<{ id: string; text: string; href: string }>;
};

export type PortfolioContent = {
  identity: {
    name: string;
    /** Headline role, second half of the home page H1. */
    role: string;
    /** Compact role line for the header brand and metadata. */
    shortRole: string;
    /** One-sentence positioning shown under the H1. */
    positioning: string;
    intro: string;
    availability: string;
    email: string;
    resumeUrl: string;
    resumePreview: string;
  };
  navigation: LinkItem[];
  about: {
    paragraphs: string[];
    principles: Array<{ id: string; title: string; text: string }>;
  };
  experience: ExperienceItem[];
  projects: ProjectItem[];
  capabilities: CapabilityGroup[];
  aiEngineering: AiEngineering;
  education: {
    title: string;
    institution: string;
    languages: string[];
  };
  socialLinks: LinkItem[];
};
