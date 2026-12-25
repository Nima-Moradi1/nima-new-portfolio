import { useEffect, useRef, type RefObject } from "react";

/**
 * Keeps a native modal `<dialog>` in step with `open`. `showModal()` is what
 * traps focus, makes the page behind inert and returns focus to the opener on
 * close; this hook adds the scroll lock and one Escape path for every browser.
 */
export function useModalDialog(
  open: boolean,
): RefObject<HTMLDialogElement | null> {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;

    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();

    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      node.close();
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleEscape, true);

    return () => {
      document.removeEventListener("keydown", handleEscape, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return dialog;
}
