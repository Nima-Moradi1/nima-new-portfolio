"use client";

import { Moon, Sun } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useTheme } from "./theme-provider";

type ThemeToggleProps = {
  /** Translated by the Server Component that mounts the toggle. */
  labels: { toLight: string; toDark: string };
  /** Shows the label next to the icon (mobile menu). */
  showLabel?: boolean;
  className?: string;
};

/**
 * The theme switch. Both icons are rendered and CSS picks one from the
 * data-theme attribute, so the icon is right before hydration even when the
 * stored theme differs from the server default.
 */
export function ThemeToggle({
  labels,
  showLabel = false,
  className,
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "dark" ? labels.toLight : labels.toDark;

  return (
    <button
      type="button"
      className={cn(
        buttonVariants({
          variant: "outline",
          size: showLabel ? "default" : "icon",
        }),
        className,
      )}
      onClick={toggleTheme}
      aria-label={showLabel ? undefined : label}
    >
      <Sun
        aria-hidden="true"
        className="[html[data-theme=light]_&]:hidden"
      />
      <Moon
        aria-hidden="true"
        className="hidden [html[data-theme=light]_&]:block"
      />
      {showLabel ? <span>{label}</span> : null}
    </button>
  );
}
