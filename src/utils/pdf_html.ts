import { escapeHtml } from "@mulmocast/deck";

/** The `<img>` a PDF page shows an image with; the data URL's media type comes from a file name. */
export const pdfImageTag = (imageDataUrl: string): string => `<img src="${escapeHtml(imageDataUrl)}" alt="">`;

/** The `<html lang>` attribute and `<title>` text of a PDF page, both chosen by the script's author. */
export const pdfDocumentHead = (lang: string, title: string): { lang: string; title: string } => ({
  lang: escapeHtml(lang),
  title: escapeHtml(title),
});
