"use client";

/**
 * The hero artwork: a still image of the studio that becomes a live 3D scene
 * on request. Nothing 3D is downloaded until "Explore 3D" is pressed, and the
 * still stays in place whenever the scene cannot run.
 */

import Image from "next/image";
import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { HERO_STILLS } from "./stills";
import { studioClassNames as classNames } from "./studio.class-names";
import styles from "./studio.module.css";
import { WebGLErrorBoundary } from "./webgl-error-boundary";

const InteractiveStudio = dynamic(
  () => import("./interactive-studio").then((m) => m.InteractiveStudio),
  { ssr: false },
);

const STILL_SIZES = "(max-width: 48rem) 92vw, (max-width: 60rem) 40vw, 30rem";

export function HeroStudio() {
  const [exploring, setExploring] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onUnavailable = useCallback(() => setFailed(true), []);
  const t = useTranslations("Employer");
  const studio = useTranslations("Studio");
  const scene = useTranslations("Scene");

  const live = exploring && ready && !failed;
  const loading = exploring && !ready && !failed;

  const alt = studio("fallbackAlt");

  return (
    <div className={classNames.root}>
      <div
        id="hero-workstation"
        className={cn(classNames.viewport, styles.viewport)}
        data-exploring={exploring}
        data-live={live}
        aria-busy={loading}
      >
        {/* One still per theme; CSS shows the matching one. The dark still is
            the default theme's picture and the largest element in the first
            viewport on phones, so it is preloaded; a lazy image is only
            discovered after layout, which cost about a second there. The
            light still stays lazy and is fetched only when that theme is on. */}
        <picture className={styles.stillFrame}>
          <Image
            src={HERO_STILLS.dark.src}
            alt={alt}
            fill
            sizes={STILL_SIZES}
            preload
            loading="eager"
            fetchPriority="high"
            placeholder="blur"
            blurDataURL={HERO_STILLS.dark.blurDataURL}
            className={cn(styles.still, styles.stillDark)}
          />
        </picture>
        <Image
          src={HERO_STILLS.light.src}
          alt={alt}
          fill
          sizes={STILL_SIZES}
          loading="lazy"
          fetchPriority="high"
          placeholder="blur"
          blurDataURL={HERO_STILLS.light.blurDataURL}
          className={cn(styles.still, styles.stillLight)}
        />
        {exploring ? (
          <WebGLErrorBoundary onError={onUnavailable} fallback={null}>
            <InteractiveStudio
              onReady={onReady}
              onUnavailable={onUnavailable}
            />
          </WebGLErrorBoundary>
        ) : null}
        {/* Always in the DOM: a live region is only announced reliably when
            it exists before its text changes. It is invisible while empty. */}
        <p className={classNames.status} role="status">
          {failed ? t("sceneUnavailable") : loading ? t("sceneLoading") : null}
        </p>
      </div>
      <div className={classNames.toolbar}>
        <Button
          variant="outline"
          className={classNames.toggle}
          aria-pressed={exploring}
          aria-controls="hero-workstation"
          onClick={() => {
            setReady(false);
            setFailed(false);
            setExploring(!exploring);
          }}
        >
          {t(exploring ? "close3d" : "explore")}
        </Button>
        {/* Always rendered, so the row never changes height when the scene
            becomes ready. */}
        <p className={classNames.hint} data-visible={live}>
          {scene("hint")}
        </p>
      </div>
    </div>
  );
}
