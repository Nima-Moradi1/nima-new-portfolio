import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import { usePortfolio } from "@/content/use-portfolio";
import { Link } from "@/i18n/navigation";
import { reveal } from "@/lib/reveal-props";
import { caseStudyTitles } from "./case-study-titles";
import styles from "./capabilities-section.module.css";
import shared from "./section.module.css";

/*
 * The artefacts the AI workflow keeps in a repository, as the copy names them:
 * guardrail files, decision records, handoff notes and MCP connectors. It is
 * an illustration of that sentence, so it is hidden from assistive technology.
 */
const GUARDRAIL_TREE = [
  "repo/",
  "├─ AGENTS.md",
  "├─ CLAUDE.md",
  "├─ docs/adr/",
  "├─ docs/handoff/",
  "└─ .mcp.json",
].join("\n");

/** Share of the initial bundle that remained: 548 KB of 2.1 MB. */
const BUNDLE_AFTER_SHARE = 0.26;

function GuardrailTree() {
  return (
    <pre className={styles.code} aria-hidden="true" dir="ltr" translate="no">
      <code>{GUARDRAIL_TREE}</code>
    </pre>
  );
}

function BundleChart() {
  const t = useTranslations("Ui.capabilities");
  return (
    <figure className={styles.chart}>
      <div className={styles.bars} aria-hidden="true">
        <span className={styles.barLabel}>{t("bundleBefore")}</span>
        <span className={styles.bar} />
        <span className={styles.barLabel}>{t("bundleAfter")}</span>
        <span
          className={styles.bar}
          data-after=""
          style={{ inlineSize: `${BUNDLE_AFTER_SHARE * 100}%` }}
        />
      </div>
      <figcaption className={shared.label}>{t("bundleCaption")}</figcaption>
    </figure>
  );
}

/** The cells that carry more than text, by capability id. */
const CELL_VISUALS: Record<string, () => React.ReactNode> = {
  ai: GuardrailTree,
  performance: BundleChart,
};

/**
 * Capabilities as a bento of exactly eight cells, one per capability group.
 * Three cells vary: a tinted lead cell, a code fragment and a small chart.
 */
export function CapabilitiesSection() {
  const { capabilities, identity, projects } = usePortfolio();
  const t = useTranslations("Employer");
  const titles = caseStudyTitles(projects);

  return (
    <section
      className={shared.section}
      id="capabilities"
      aria-labelledby="capabilities-title"
    >
      <div className={shared.shell}>
        <div className={shared.head} {...reveal()}>
          <h2 className={shared.heading} id="capabilities-title">
            {t("skills")}
          </h2>
          <p className={shared.lede}>
            <EmphasizedText text={identity.intro} />
          </p>
        </div>
        <div className={styles.bento}>
          {capabilities.map((group, index) => {
            const evidenceTitle = group.evidenceHref
              ? titles.get(group.evidenceHref)
              : undefined;
            const Visual = CELL_VISUALS[group.id];
            return (
              <article
                className={styles.cell}
                key={group.id}
                data-cell={group.id}
                {...reveal(index % 2)}
              >
                <h3 className={styles.title}>{group.title}</h3>
                <p className={shared.copy}>
                  <EmphasizedText text={group.description} />
                </p>
                {Visual ? <Visual /> : null}
                <ul className={`${shared.tags} ${styles.skills}`}>
                  {group.skills.map((skill) => (
                    <li key={skill}>
                      <Badge variant="tech">
                        <bdi dir="ltr" translate="no">
                          {skill}
                        </bdi>
                      </Badge>
                    </li>
                  ))}
                </ul>
                {group.evidenceHref && evidenceTitle ? (
                  <Link className="text-link" href={group.evidenceHref}>
                    {t("caseStudy")}: {evidenceTitle}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
