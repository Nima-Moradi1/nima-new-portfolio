/**
 * Scroll reveals for browsers without CSS view timelines (globals.css holds
 * the motion itself). One shared IntersectionObserver marks each
 * [data-reveal] element once, then stops watching it.
 *
 * The hidden start state is switched on only after the first pass has marked
 * everything that is already on screen or above it, so visible content never
 * disappears and a page without JavaScript shows everything.
 */
export function observeReveals(): () => void {
  const root = document.documentElement;
  const targets = document.querySelectorAll<HTMLElement>("[data-reveal]");
  if (targets.length === 0) return () => undefined;

  let armed = false;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
          (entry.target as HTMLElement).dataset.revealed = "";
          observer.unobserve(entry.target);
        }
      }
      if (!armed) {
        armed = true;
        root.dataset.revealIo = "";
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  for (const target of targets) observer.observe(target);

  return () => {
    observer.disconnect();
    delete root.dataset.revealIo;
  };
}
