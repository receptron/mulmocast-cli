import fs from "fs";
import { MulmoStudioContext } from "../types/index.js";
import { localizedText } from "../utils/utils.js";
import { writingMessage } from "../utils/file.js";
import { MulmoStudioContextMethods } from "../methods/mulmo_studio_context.js";
import path from "path";
import { escapeHtml } from "@mulmocast/deck";
import { markdownLinkDestination } from "../utils/html_escape.js";

const generateMarkdownContent = (context: MulmoStudioContext, imageWidth?: string): string => {
  const { studio, multiLingual, lang = "en" } = context;

  const title = studio.script.title || "MulmoCast Content";
  const description = studio.script.description || "";

  let markdown = `# ${title}\n\n`;

  if (description) {
    markdown += `${description}\n\n`;
  }

  studio.script.beats.forEach((beat, index) => {
    const text = localizedText(beat, multiLingual?.[index], lang);
    const studioBeat = studio.beats[index];

    if (text.trim() || studioBeat?.markdown || studioBeat?.imageFile) {
      if (studioBeat?.markdown) {
        markdown += `${studioBeat.markdown}\n\n`;
      } else if (studioBeat?.imageFile) {
        const imagePath = path.relative(context.fileDirs.outDirPath, studioBeat.imageFile);
        if (imageWidth) {
          // An HTML tag is HTML wherever the markdown is rendered, and a
          // `source: { kind: "path" }` beat puts the author's own path here — the same shape
          // and the same input as the `<img>` in actions/html.ts.
          const altText = `Beat ${index + 1}`;
          markdown += `<img src="${escapeHtml(imagePath)}" alt="${escapeHtml(altText)}" width="${escapeHtml(imageWidth)}" />\n\n`;
        } else {
          // Use standard markdown image syntax
          markdown += `![Beat ${index + 1}](${markdownLinkDestination(imagePath)})\n\n`;
        }
      }

      if (text.trim()) {
        markdown += `${text}\n\n`;
      }
    }
  });

  return markdown;
};

export const markdownFilePath = (context: MulmoStudioContext) => {
  const { studio, fileDirs, lang = "en" } = context;
  // Add language suffix only when target language is different from script's original language
  const langSuffix = studio.script.lang !== lang ? `_${lang}` : "";
  const filename = `${studio.filename}${langSuffix}.md`;
  return path.join(fileDirs.outDirPath, filename);
};

const generateMarkdown = async (context: MulmoStudioContext, imageWidth?: string): Promise<void> => {
  const outputMarkdownPath = markdownFilePath(context);
  const markdownContent = generateMarkdownContent(context, imageWidth);

  fs.writeFileSync(outputMarkdownPath, markdownContent, "utf8");
  writingMessage(outputMarkdownPath);
};

export const markdown = async (context: MulmoStudioContext, imageWidth?: string): Promise<void> => {
  try {
    MulmoStudioContextMethods.setSessionState(context, "markdown", true);
    await generateMarkdown(context, imageWidth);
    MulmoStudioContextMethods.setSessionState(context, "markdown", false, true);
  } catch (error) {
    MulmoStudioContextMethods.setSessionState(context, "markdown", false, false);
    throw error;
  }
};
