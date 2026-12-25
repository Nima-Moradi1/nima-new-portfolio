/**
 * Fallback for the header progress bar in browsers without CSS scroll
 * timelines. It writes one custom property at most once per frame; the bar
 * turns that number into a transform. No React state is involved.
 */
export function startScrollProgress(target: HTMLElement): () => void {
  let frame = 0;

  const write = () => {
    frame = 0;
    const root = document.documentElement;
    const distance = root.scrollHeight - window.innerHeight;
    const progress = distance > 0 ? window.scrollY / distance : 0;
    target.style.setProperty(
      "--scroll-progress",
      Math.min(1, Math.max(0, progress)).toFixed(4),
    );
  };
  const schedule = () => {
    if (frame === 0) frame = window.requestAnimationFrame(write);
  };

  write();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });

  return () => {
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    if (frame !== 0) window.cancelAnimationFrame(frame);
    target.style.removeProperty("--scroll-progress");
  };
}
