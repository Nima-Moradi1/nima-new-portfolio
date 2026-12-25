import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/reveal-props";
import styles from "./proof-strip.module.css";
import shared from "./section.module.css";

/** The four approved facts, in reading order. Copy lives in `Ui.proof`. */
const FACTS = ["years", "platforms", "bundle", "delivery"] as const;

/**
 * A band of four facts directly under the hero. Each fact is a term and its
 * value in one description list; CSS shows the value first.
 */
export function ProofStrip() {
  const t = useTranslations("Ui.proof");

  return (
    <section className={styles.strip} aria-label={t("label")}>
      <dl className={cn(shared.shell, styles.list)}>
        {FACTS.map((fact, index) => (
          <div className={styles.fact} key={fact} {...reveal(index)}>
            <dt className={styles.term}>{t(`${fact}.label`)}</dt>
            <dd className={styles.figure}>
              {fact === "delivery" ? (
                <span className={styles.prefix}>{t("delivery.prefix")} </span>
              ) : null}
              <span className={styles.value}>{t(`${fact}.value`)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
