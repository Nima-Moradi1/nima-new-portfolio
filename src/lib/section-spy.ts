/**
 * Marks the in-page navigation link of the section being read with
 * aria-current. One IntersectionObserver watches a thin line across the
 * viewport; the section that crosses it is the current one.
 *
 * Links opt in with data-section-link="<section id>". The attribute is written
 * straight to the DOM, so the header stays a Server Component.
 */
const LINK_SELECTOR = "a[data-section-link]";

/** Reading line: 40% from the top, where the eye rests under the header. */
const READING_LINE = "-40% 0px -60% 0px";

let currentSection: string | null = null;

/** Applies the current section to every opted-in link under `root`. */
export function markCurrentSection(root: ParentNode = document): void {
  for (const link of root.querySelectorAll<HTMLAnchorElement>(LINK_SELECTOR)) {
    if (currentSection && link.dataset.sectionLink === currentSection) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

export function observeSections(): () => void {
  const ids = new Set(
    [...document.querySelectorAll<HTMLAnchorElement>(LINK_SELECTOR)].flatMap(
      (link) => link.dataset.sectionLink ?? [],
    ),
  );
  const sections = [...ids].flatMap(
    (id) => document.getElementById(id) ?? [],
  );
  if (sections.length === 0) return () => undefined;

  const crossing = new Set<string>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) crossing.add(entry.target.id);
        else crossing.delete(entry.target.id);
      }
      // Adjacent sections can both touch the line; the later one wins.
      const next =
        sections.findLast((section) => crossing.has(section.id))?.id ?? null;
      if (next === currentSection) return;
      currentSection = next;
      markCurrentSection();
    },
    { rootMargin: READING_LINE },
  );
  for (const section of sections) observer.observe(section);

  return () => {
    observer.disconnect();
    currentSection = null;
    markCurrentSection();
  };
}
