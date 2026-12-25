"use client";

import { FileText, LampDesk, RotateCcw, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { studioClassNames as classNames } from "./studio.class-names";

type StudioControlsProps = {
  /** The lamp is on in the dark theme. */
  lampOn: boolean;
  /** -1 rotates the room to the left, 1 to the right. */
  onRotate: (direction: -1 | 1) => void;
  onToggleLamp: () => void;
  onOpenResume: () => void;
};

/**
 * The keyboard and assistive-technology equivalents of everything that can
 * be done inside the canvas: rotate, switch the lamp (the site theme) and
 * open the résumé. Real buttons, never canvas hit targets.
 */
export function StudioControls({
  lampOn,
  onRotate,
  onToggleLamp,
  onOpenResume,
}: StudioControlsProps) {
  const employer = useTranslations("Employer");
  const scene = useTranslations("Scene");

  return (
    <div
      className={classNames.controls}
      role="group"
      aria-label={scene("controls")}
    >
      <Button
        size="icon"
        variant="outline"
        className={classNames.control}
        aria-label={employer("rotateLeft")}
        onClick={() => onRotate(-1)}
      >
        <RotateCcw aria-hidden="true" />
      </Button>
      <Button
        size="icon"
        variant="outline"
        className={classNames.control}
        aria-label={employer("rotateRight")}
        onClick={() => onRotate(1)}
      >
        <RotateCw aria-hidden="true" />
      </Button>
      <Button
        size="icon"
        variant="outline"
        className={classNames.control}
        aria-label={scene("lamp")}
        aria-pressed={lampOn}
        title={scene(lampOn ? "lampOnHint" : "lampOffHint")}
        onClick={onToggleLamp}
      >
        <LampDesk aria-hidden="true" />
      </Button>
      <Button
        size="icon"
        variant="outline"
        className={classNames.control}
        aria-label={scene("openResume")}
        onClick={onOpenResume}
      >
        <FileText aria-hidden="true" />
      </Button>
    </div>
  );
}
