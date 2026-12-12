import { escapeHtml } from "@mulmocast/deck";

/** The `<img>` a PDF page shows an image with; the data URL's media type comes from a file name. */
export const pdfImageTag = (imageDataUrl: string): string => `<img src="${escapeHtml(imageDataUrl)}" alt="">`;
