"use client";

import Image from "next/image";
import { ArrowUpRight, Download, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MouseEvent, SyntheticEvent } from "react";
import { Button } from "@/components/ui/button";
import { RESUME_DOWNLOAD_NAME } from "@/content/resume";
import { usePortfolio } from "@/content/use-portfolio";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { cn } from "@/lib/cn";
import styles from "./resume-dialog.module.css";

type ResumeDialogProps = {
  open: boolean;
  resumeUrl: string;
  onClose: () => void;
};

/** Pixel size of public/assets/nima-moradirad-resume-preview.webp (page 1). */
const PREVIEW_WIDTH = 893;
const PREVIEW_HEIGHT = 1263;

/**
 * A preview of the résumé with its two actions: download the PDF, or open it
 * in a new tab. The preview shows page 1 of 2 and says so.
 */
export function ResumeDialog({ open, resumeUrl, onClose }: ResumeDialogProps) {
  const portfolio = usePortfolio();
  const t = useTranslations("ResumeDialog");
  const pages = useTranslations("Pages.resume");
  const a11y = useTranslations("A11y");
  const dialog = useModalDialog(open);

  // The dialog element is its own scrim, so a click on it is a click outside.
  function handleScrimClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) event.currentTarget.close();
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    dialog.current?.close();
  }

  return (
    <dialog
      ref={dialog}
      className={cn("resume-dialog", styles.dialog)}
      aria-labelledby="resume-dialog-title"
      aria-describedby="resume-dialog-description"
      onCancel={handleCancel}
      onClose={onClose}
      onClick={handleScrimClick}
    >
      <div className={styles.panel}>
        <header className={styles.header}>
          <h2 className={styles.title} id="resume-dialog-title">
            {t("title")}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("close")}
            onClick={() => dialog.current?.close()}
          >
            <X aria-hidden="true" className="size-5" />
          </Button>
        </header>

        <div className={styles.content}>
          <figure className={styles.preview}>
            {/* The résumé is an English document on every locale's page. */}
            <div
              className={cn("resume-dialog__viewport", styles.viewport)}
              tabIndex={0}
              lang="en"
              dir="ltr"
              data-artifact-language="en"
            >
              <Image
                src={portfolio.identity.resumePreview}
                alt={t("previewAlt")}
                width={PREVIEW_WIDTH}
                height={PREVIEW_HEIGHT}
                sizes="(max-width: 30rem) 92vw, 28rem"
                loading={open ? "eager" : "lazy"}
                className={styles.page}
              />
            </div>
            <figcaption className={styles.pageCount}>
              {pages("pageCount")}
            </figcaption>
          </figure>

          <div className={styles.details}>
            <p className={styles.description} id="resume-dialog-description">
              {t("description")}
            </p>
            <p className={styles.file}>
              <span className="sr-only">{pages("file")}: </span>
              <bdi dir="ltr" translate="no">
                {RESUME_DOWNLOAD_NAME}
              </bdi>
              <span>{pages("format")}</span>
            </p>
            <div className={styles.actions}>
              <Button asChild>
                <a href={resumeUrl} download={RESUME_DOWNLOAD_NAME}>
                  <Download aria-hidden="true" />
                  {t("download")}
                </a>
              </Button>
              <Button asChild variant="outline">
                <a
                  href={resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t("open")} (${a11y("externalSuffix")})`}
                >
                  {t("open")}
                  <ArrowUpRight
                    aria-hidden="true"
                    className={styles.external}
                  />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
