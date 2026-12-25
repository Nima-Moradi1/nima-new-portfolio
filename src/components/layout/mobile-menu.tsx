"use client";

import { Menu } from "lucide-react";
import { useState, type MouseEvent, type ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { markCurrentSection } from "@/lib/section-spy";

type MobileMenuProps = {
  /** The menu body, rendered by the Server Component header. */
  children: ReactNode;
  /** Translated on the server so this island needs no message catalog. */
  labels: { open: string; close: string; title: string };
  className?: string;
  contentClassName?: string;
  titleClassName?: string;
};

/**
 * The mobile navigation: a modal sheet with focus trap, Escape and scroll
 * lock from Radix Dialog. The dialog is named by its visible title only, and
 * the navigation inside carries its own landmark name, so a screen reader
 * hears each name once.
 */
export function MobileMenu({
  children,
  labels,
  className,
  contentClassName,
  titleClassName,
}: MobileMenuProps) {
  const [open, setOpen] = useState(false);

  // Following any link in the menu closes it. The links themselves stay
  // server-rendered anchors, so one delegated handler covers all of them.
  const closeOnLink = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest("a")) {
      setOpen(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className={cn(
            buttonVariants({ variant: "outline", size: "icon" }),
            className,
          )}
          aria-label={labels.open}
        >
          <Menu aria-hidden="true" className="size-5" />
        </button>
      </SheetTrigger>
      <SheetContent
        side="top"
        className={contentClassName}
        closeLabel={labels.close}
        aria-describedby={undefined}
        // The links mount with the sheet: give them the current section now.
        onOpenAutoFocus={() => markCurrentSection()}
      >
        <SheetTitle className={titleClassName}>{labels.title}</SheetTitle>
        <div onClick={closeOnLink}>{children}</div>
      </SheetContent>
    </Sheet>
  );
}
