import { ChevronDown } from "lucide-react";
import { useLocale } from "next-intl";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/reveal-props";
import { getFaq } from "@/lib/seo/facts";
import styles from "./faq-section.module.css";
import shared from "./section.module.css";

/**
 * Frequently asked questions: the answers a recruiter or an AI assistant
 * looks for first. The questions are native `details` elements, so they work
 * without JavaScript and every answer stays in the document for search
 * engines. `getFaq` is also the source of the `FAQPage` structured data, so
 * the visible text and the data cannot differ.
 */
export function FaqSection() {
  const locale = useLocale() as AppLocale;
  const faq = getFaq(locale);

  return (
    <section className={shared.section} id="faq" aria-labelledby="faq-title">
      <div className={cn(shared.shell, styles.grid)}>
        <h2 className={shared.heading} id="faq-title" {...reveal()}>
          {faq.title}
        </h2>
        <div className={styles.list} {...reveal()}>
          {faq.items.map((item) => (
            <details className={styles.item} key={item.id}>
              <summary className={styles.question}>
                <h3 className={styles.questionText}>{item.question}</h3>
                <ChevronDown aria-hidden="true" className={styles.icon} />
              </summary>
              <p className={cn(shared.copy, styles.answer)}>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
