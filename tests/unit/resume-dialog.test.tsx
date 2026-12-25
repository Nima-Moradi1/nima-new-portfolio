import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResumeDialog } from "@/components/ui/resume-dialog";
import { RESUME_DOWNLOAD_NAME } from "@/content/resume";
import { renderWithIntl, testMessages } from "../helpers/render-with-intl";

function renderDialog(locale: "en" | "fa" | "de" = "en") {
  return renderWithIntl(
    <ResumeDialog
      open={false}
      resumeUrl="/nima-moradirad-resume.pdf"
      onClose={vi.fn()}
    />,
    { locale },
  );
}

describe("ResumeDialog", () => {
  it("renders one optimized résumé page and the PDF actions", () => {
    renderDialog();

    const messages = testMessages.en.ResumeDialog;
    const preview = screen.getByAltText(messages.previewAlt);
    expect(preview.getAttribute("src")).toContain(
      "nima-moradirad-resume-preview.webp",
    );
    expect(screen.getAllByAltText(messages.previewAlt)).toHaveLength(1);
    expect(screen.queryByText(/Page 02/i)).not.toBeInTheDocument();
    expect(screen.getByText(messages.description)).toBeInTheDocument();
    expect(screen.getByText(messages.open).closest("a")).toHaveAttribute(
      "href",
      "/nima-moradirad-resume.pdf",
    );
    expect(screen.getByText(messages.download).closest("a")).toHaveAttribute(
      "download",
    );

    const viewport = preview.closest(".resume-dialog__viewport");
    expect(viewport).toHaveAttribute("lang", "en");
    expect(viewport).toHaveAttribute("dir", "ltr");
    expect(viewport).toHaveAttribute("data-artifact-language", "en");
  });

  it("declares the real pixel size of the preview and which page it shows", () => {
    renderDialog();

    const preview = screen.getByAltText(
      testMessages.en.ResumeDialog.previewAlt,
    );
    // public/assets/nima-moradirad-resume-preview.webp is 893 x 1263.
    expect(preview).toHaveAttribute("width", "893");
    expect(preview).toHaveAttribute("height", "1263");
    expect(
      preview.closest("figure")?.querySelector("figcaption"),
    ).toHaveTextContent(testMessages.en.Pages.resume.pageCount);
    expect(testMessages.en.Pages.resume.pageCount).toBe("Page 1 of 2");
  });

  it("offers one download under a readable file name and one way to open the PDF", () => {
    const { container } = renderDialog();
    const messages = testMessages.en.ResumeDialog;
    const download = screen.getByText(messages.download).closest("a");
    const open = screen.getByText(messages.open).closest("a");

    expect(container.querySelectorAll("a[download]")).toHaveLength(1);
    expect(download).toHaveAttribute("download", RESUME_DOWNLOAD_NAME);
    expect(download).toHaveAttribute("href", "/nima-moradirad-resume.pdf");
    expect(download).not.toHaveAttribute("target");
    expect(screen.getByText(RESUME_DOWNLOAD_NAME)).toHaveAttribute(
      "translate",
      "no",
    );
    expect(open).toHaveAttribute("target", "_blank");
    expect(open).toHaveAttribute("rel", "noopener noreferrer");
    expect(open?.getAttribute("aria-label")).toContain("opens in a new tab");
  });

  it("is a labelled, described native dialog with a named close button", () => {
    const { container } = renderDialog();
    const dialog = container.querySelector("dialog");
    const messages = testMessages.en.ResumeDialog;

    expect(dialog).not.toHaveAttribute("open");
    expect(
      container.querySelector(`#${dialog?.getAttribute("aria-labelledby")}`),
    ).toHaveTextContent(messages.title);
    expect(
      container.querySelector(`#${dialog?.getAttribute("aria-describedby")}`),
    ).toHaveTextContent(messages.description);
    expect(
      container.querySelector(`button[aria-label="${messages.close}"]`),
    ).toHaveAttribute("type", "button");
  });

  it.each(["fa", "de"] as const)(
    "localizes the page count and the actions in %s",
    (locale) => {
      renderDialog(locale);

      expect(
        screen.getByText(testMessages[locale].Pages.resume.pageCount),
      ).toBeInTheDocument();
      expect(
        screen.getByText(testMessages[locale].ResumeDialog.download),
      ).toBeInTheDocument();
    },
  );
});
