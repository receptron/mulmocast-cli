import { z } from "zod";
import { htmlLLMProvider, provider2TTSAgent, provider2ImageAgent, provider2MovieAgent, defaultProviders, provider2SoundEffectAgent } from "./provider2agent.js";
import { currentMulmoScriptVersion, SAFE_ELEMENT_ID } from "./const.js";
import { mulmoVideoFilterSchema } from "./schema_video_filter.js";
import { mulmoSlideMediaSchema, slideThemeSchema, slideBrandingSchema } from "@mulmocast/deck";

// Re-export video filter schema
export { mulmoVideoFilterSchema } from "./schema_video_filter.js";

// Re-export slide schema
export { mulmoSlideMediaSchema } from "@mulmocast/deck";

export const langSchema = z.string();
const URLStringSchema = z.url();

export const localizedTextSchema = z
  .object({
    text: z.string(),
    lang: langSchema,
    // caption: z.string(),
    texts: z.array(z.string()).optional(),
    ttsTexts: z.array(z.string()).optional(), // TODO remove
    cacheKey: z.string(),
    duration: z.number().optional(), // generated // video duration time(ms)
    // filename: z.string().optional(), // generated //
  })
  .strict();

export const multiLingualTextsSchema = z.record(langSchema, localizedTextSchema);

export const speechOptionsSchema = z
  .object({
    speed: z.number().optional(), // default: 1.0 for google, elevenlabs
    instruction: z.string().optional(), // for tts openai
    decoration: z.string().optional(), // for kotodama. default: neutral
    stability: z.number().optional(), // for elevenLabs
    similarity_boost: z.number().optional(), // for elevenLabs
    languageCode: z.string().optional().describe("Google TTS: BCP-47 language code of the voice, such as ja-JP. Default en-US"),
    ssmlGender: z.enum(["MALE", "FEMALE", "NEUTRAL", "SSML_VOICE_GENDER_UNSPECIFIED"]).optional().describe("Google TTS: voice gender. Default FEMALE"),
  })
  .strict();

const speakerIdSchema = z.string();

export const defaultSpeaker = "Presenter";

export const text2SpeechProviderSchema = z.enum(Object.keys(provider2TTSAgent) as [string, ...string[]]).default(defaultProviders.tts);

// Talking avatars (AvatarScript): a speaker can speak with an avatar shown over the beat visuals.
const avatarPercentSchema = z.string().regex(/^-?\d+(\.\d+)?%$/, 'a percentage such as "84%"');
export const avatarPositionSchema = z
  .object({
    x: avatarPercentSchema.optional().describe("Horizontal centre of the avatar, % of the canvas width. Default 84%"),
    y: avatarPercentSchema.optional().describe("Bottom edge of the avatar, % of the canvas height. Default 100%"),
    scale: avatarPercentSchema.optional().describe("Height of the avatar, % of the canvas height. Default 62%"),
  })
  .strict();
export const avatarEmotionSchema = z.enum(["neutral", "happy", "sad", "angry", "surprised", "relaxed"]);
export const speakerAvatarSchema = z
  .object({
    source: z
      .string()
      .describe("AvatarScript avatar package (a folder with avatar.json, or a mesh-avatar-studio project): a path relative to the script, or an http(s) URL"),
    position: avatarPositionSchema.optional(),
  })
  .strict();
export const mulmoAvatarParamsSchema = z
  .object({
    position: avatarPositionSchema.optional(),
    emotion: avatarEmotionSchema.optional().describe("The avatar's expression during this beat"),
    motions: z
      .array(
        z
          .object({
            motion: z.string().describe("Motion name, e.g. nod, tilt, think, giggle, surprise"),
            at: z.string().optional().describe("Words of the beat's text where the motion starts. Default: the start of the beat"),
          })
          .strict(),
      )
      .optional(),
    hidden: z.boolean().optional().describe("Hide the speaker's avatar during this beat"),
  })
  .strict();

export const speakerDataSchema = z
  .object({
    displayName: z.record(langSchema, z.string()).optional(),
    voiceId: z.string(),
    isDefault: z.boolean().optional(),
    speechOptions: speechOptionsSchema.optional(),
    provider: text2SpeechProviderSchema.optional(),
    model: z.string().optional().describe("TTS model to use for this speaker"),
    baseURL: z.string().optional(), // Azure/custom endpoint URL
    apiVersion: z.string().optional(), // Azure API version (e.g., "2025-04-01-preview")
    avatar: speakerAvatarSchema.optional().describe("Avatar shown over the beat visuals, speaking this speaker's lines"),
  })
  .strict();

export const speakerSchema = speakerDataSchema.extend({
  lang: z.record(langSchema, speakerDataSchema).optional(),
});

export const speakerDictionarySchema = z.record(speakerIdSchema, speakerSchema);

export const mulmoSpeechParamsSchema = z
  .object({
    speakers: speakerDictionarySchema,
  })
  .default({
    speakers: {
      [defaultSpeaker]: {
        provider: defaultProviders.tts,
        voiceId: "shimmer",
        displayName: {
          en: defaultSpeaker,
        },
      },
    },
  });

export const mediaSourceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("url"), url: URLStringSchema }).strict(), // https://example.com/foo.pdf
  z.object({ kind: z.literal("base64"), data: z.string().min(1) }).strict(), // base64
  z.object({ kind: z.literal("path"), path: z.string().min(1) }).strict(), // foo.pdf
]);

export const mediaSourceMermaidSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("url"), url: URLStringSchema }).strict(), // https://example.com/foo.pdf
  z.object({ kind: z.literal("base64"), data: z.string().min(1) }).strict(), // base64
  z.object({ kind: z.literal("text"), text: z.string().min(1) }).strict(), // plain text
  z.object({ kind: z.literal("path"), path: z.string().min(1) }).strict(), // foo.pdf
]);

// Background image schema for markdown and textSlide
export const backgroundImageSourceSchema = z.object({
  source: mediaSourceSchema,
  size: z.enum(["cover", "contain", "fill", "auto"]).optional(), // default: "cover", "fill" stretches to 100% 100%
  opacity: z.number().min(0).max(1).optional(), // default: 1
});

export const backgroundImageSchema = z
  .union([
    z.string(), // Simple: URL string
    backgroundImageSourceSchema,
  ])
  .nullable()
  .optional();

// String is easier for AI, string array is easier for human
const stringOrStringArray = z.union([z.string(), z.array(z.string())]);

export const row2Schema = z.tuple([
  stringOrStringArray, // left
  stringOrStringArray, // right
]);

export const grid2x2Schema = z.tuple([
  stringOrStringArray, // top-left
  stringOrStringArray, // top-right
  stringOrStringArray, // bottom-left
  stringOrStringArray, // bottom-right
]);

// Frame: optional header and sidebar
const layoutFrameSchema = z.object({
  header: stringOrStringArray.optional(),
  "sidebar-left": stringOrStringArray.optional(),
});

// Main: exactly one of row-2, 2x2, or content
const layoutMainSchema = z.union([z.object({ "row-2": row2Schema }), z.object({ "2x2": grid2x2Schema }), z.object({ content: stringOrStringArray })]);

// Combine frame + main (loose validation - extra properties not rejected at schema level)
export const markdownLayoutSchema = layoutFrameSchema.and(layoutMainSchema);

export const mulmoMarkdownMediaSchema = z
  .object({
    type: z.literal("markdown"),
    markdown: z.union([stringOrStringArray, markdownLayoutSchema]),
    style: z.string().optional(),
    backgroundImage: backgroundImageSchema,
  })
  .strict();

const mulmoWebMediaSchema = z
  .object({
    type: z.literal("web"),
    url: URLStringSchema,
  })
  .strict();

const mulmoPdfMediaSchema = z
  .object({
    type: z.literal("pdf"),
    source: mediaSourceSchema,
  })
  .strict();

// Media type literals shared by imageParams.images entries and beat images. Compare via
// these identifiers (e.g. entry.type === ImageMediaType.ImagePrompt) instead of raw strings.
export const ImageMediaType = {
  Image: "image",
  ImagePrompt: "imagePrompt",
  Movie: "movie",
  MoviePrompt: "moviePrompt",
  Beat: "beat",
  VoiceOver: "voice_over",
  Remotion: "remotion",
} as const;

// Beat image types whose still derives from the movie or another beat — they cannot supply
// their own still for the $beatImage frame sentinel.
export const beatImageTypesWithoutOwnStill: readonly string[] = [ImageMediaType.Movie, ImageMediaType.Beat, ImageMediaType.VoiceOver];

export const mulmoImageMediaSchema = z
  .object({
    type: z.literal(ImageMediaType.Image),
    source: mediaSourceSchema,
  })
  .strict();

const mulmoSvgMediaSchema = z
  .object({
    type: z.literal("svg"),
    source: mediaSourceSchema,
  })
  .strict();

export const mulmoMovieMediaSchema = z
  .object({
    type: z.literal(ImageMediaType.Movie),
    source: mediaSourceSchema,
  })
  .strict();

export const mulmoMoviePromptMediaSchema = z
  .object({
    type: z.literal(ImageMediaType.MoviePrompt),
    prompt: z.string().min(1),
    imageName: z.string().optional().describe("Reference an imageRefs key to use as image-to-video input"),
  })
  .strict();

export const mulmoTextSlideMediaSchema = z
  .object({
    type: z.literal("textSlide"),
    slide: z.object({
      title: z.string(),
      subtitle: z.string().optional(),
      bullets: z.array(z.string()).optional(),
    }),
    style: z.string().optional(),
    backgroundImage: backgroundImageSchema,
  })
  .strict();

export const captionSplitSchema = z.enum(["none", "estimate"]).default("none");

export const textSplitSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("none") }),
  z.object({
    type: z.literal("delimiters"),
    delimiters: z.array(z.string()).optional(), // default: ["。", "？", "！", ".", "?", "!"]
  }),
]);

export const mulmoCaptionParamsSchema = z
  .object({
    lang: langSchema.optional(),
    styles: z.array(z.string()).optional(), // css styles
    captionSplit: captionSplitSchema.optional(), // how to determine caption timing
    textSplit: textSplitSchema.optional(), // how to split text into segments (default: none)
    bottomOffset: z.number().min(0).max(100).optional(), // bottom offset in percentage (e.g., 20 = 20% from bottom)
  })
  .strict();

export const mulmoChartMediaSchema = z
  .object({
    type: z.literal("chart"),
    title: z.string(),
    chartData: z.record(z.string(), z.any()),
    style: z.string().optional(),
    backgroundImage: backgroundImageSchema,
  })
  .strict();

export const mulmoMermaidMediaSchema = z
  .object({
    type: z.literal("mermaid"),
    title: z.string().describe("The title of the diagram"),
    code: mediaSourceMermaidSchema.describe("The code of the mermaid diagram"),
    appendix: z.array(z.string()).optional().describe("The appendix of the mermaid diagram; typically, style information."),
    style: z.string().optional(),
    backgroundImage: backgroundImageSchema,
  })
  .strict();

// Swipe-inspired element animation schemas
const swipePositionValue = z.union([z.number(), z.string()]);

const swipeTransitionSchema = z
  .object({
    opacity: z.number().min(0).max(1).optional(),
    rotate: z.number().optional(),
    scale: z.union([z.number(), z.tuple([z.number(), z.number()])]).optional(),
    translate: z.tuple([z.number(), z.number()]).optional(),
    bc: z.string().optional(),
    timing: z.tuple([z.number(), z.number()]).default([0, 1]).optional().describe("Animation timing [start, end] as ratio 0.0-1.0 of beat duration"),
  })
  .strict();

const swipeLoopSchema = z
  .object({
    style: z.enum(["vibrate", "blink", "wiggle", "spin", "shift", "bounce", "pulse"]),
    count: z.number().optional().describe("Number of loop iterations. 0 = infinite"),
    delta: z.number().optional().describe("Distance for vibrate / angle for wiggle"),
    duration: z.number().optional().describe("Duration of one cycle in seconds"),
    direction: z.enum(["n", "s", "e", "w"]).optional().describe("Direction for shift animation"),
    clockwise: z.boolean().optional().describe("Spin direction. Default: true"),
  })
  .strict();

const swipeShadowSchema = z
  .object({
    color: z.string().optional().default("black"),
    offset: z.tuple([z.number(), z.number()]).optional().default([1, 1]),
    opacity: z.number().optional().default(0.5),
    radius: z.number().optional().default(1),
  })
  .strict();

export const swipeElementSchema: z.ZodType = z.lazy(() =>
  z
    .object({
      id: z
        .string()
        .regex(SAFE_ELEMENT_ID, "must start with a letter or underscore, then letters, digits, hyphens or underscores")
        .optional()
        .describe("Element id. Used as an HTML id and as a CSS selector in the generated animation script, so it must match [A-Za-z_][A-Za-z0-9_-]*."),
      // Position & size
      x: swipePositionValue.optional(),
      y: swipePositionValue.optional(),
      w: swipePositionValue.optional(),
      h: swipePositionValue.optional(),
      pos: z.tuple([swipePositionValue, swipePositionValue]).optional().describe("Position by anchor point [x, y]"),
      // Visual
      bc: z.string().optional().describe("Background color"),
      opacity: z.number().min(0).max(1).optional(),
      rotate: z.number().optional(),
      scale: z.union([z.number(), z.tuple([z.number(), z.number()])]).optional(),
      translate: z.tuple([z.number(), z.number()]).optional(),
      cornerRadius: z.number().optional(),
      borderWidth: z.number().optional(),
      borderColor: z.string().optional(),
      shadow: swipeShadowSchema.optional(),
      clip: z.boolean().optional(),
      // Content
      text: z.string().optional(),
      fontSize: z.union([z.number(), z.string()]).optional(),
      fontWeight: z.string().optional(),
      textColor: z.string().optional(),
      textAlign: z.enum(["center", "left", "right"]).optional(),
      lineHeight: z.union([z.number(), z.string()]).optional(),
      img: z.string().optional().describe("Image URL or image:ref"),
      imgFit: z.enum(["contain", "cover", "fill"]).optional().default("contain"),
      // Animation
      to: swipeTransitionSchema.optional().describe("Transition animation"),
      loop: swipeLoopSchema.optional().describe("Loop animation"),
      // Children
      elements: z.array(z.lazy(() => swipeElementSchema)).optional(),
    })
    .strict(),
);

export const htmlTailwindAnimationSchema = z.union([
  z.literal(true),
  z.object({
    fps: z.number().min(1).max(60).optional().default(30),
    movie: z.boolean().optional().describe("Use CDP screencast for real-time recording (experimental, faster). Default: false (frame-by-frame screenshot)."),
  }),
]);

export const mulmoHtmlTailwindMediaSchema = z
  .object({
    type: z.literal("html_tailwind"),
    html: stringOrStringArray.optional(),
    script: stringOrStringArray.optional().describe("JavaScript code for the beat. Injected as a <script> tag after html. Use for render() function etc."),
    elements: z
      .array(swipeElementSchema)
      .optional()
      .describe("Swipe-style declarative animation elements. Converted to HTML + render() automatically. Use this OR html, not both."),
    animation: htmlTailwindAnimationSchema
      .optional()
      .describe("Enable frame-based animation (Remotion-style). true for defaults (30fps), or { fps: N } for custom frame rate."),
  })
  .strict();

export const mulmoBeatReferenceMediaSchema = z
  .object({
    type: z.literal(ImageMediaType.Beat),
    id: z.string().optional().describe("Specifies the beat to reference."),
  })
  .strict();

export const mulmoVoiceOverMediaSchema = z
  .object({
    type: z.literal(ImageMediaType.VoiceOver),
    startAt: z.number().optional().describe("The time to start the voice over the video in seconds."),
  })
  .strict();

export const mulmoVisionMediaSchema = z
  .object({
    type: z.literal("vision"),
    style: z.string().min(1),
    data: z.record(z.string(), z.any()),
  })
  .strict();

export const remotionCodeSourceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("text"), text: z.string().min(1) }).strict(),
  z.object({ kind: z.literal("path"), path: z.string().min(1).describe("Relative to the script") }).strict(),
]);

const remotionMediaShape = {
  type: z.literal(ImageMediaType.Remotion),
  fps: z.number().min(1).max(60).optional().describe("Frame rate of the rendered video. Default: 30."),
};

// Two strict shapes rather than one object with a refine, so the bundled JSON schema states "prompt or code, not both" too.
export const mulmoRemotionMediaSchema = z.union([
  z
    .object({
      ...remotionMediaShape,
      prompt: z.string().min(1).describe("What the scene shows. Claude Code (claude -p) writes a Remotion component from it."),
    })
    .strict(),
  z
    .object({
      ...remotionMediaShape,
      code: remotionCodeSourceSchema.describe("A finished Remotion component (TSX that default-exports the scene). It is rendered as is, without claude -p."),
    })
    .strict(),
]);

export const mulmoRemotionParamsSchema = z
  .object({
    brief: z.string().optional().describe("Whole-video art direction shared by every remotion beat (palette, type, mood), so all scenes look like one film."),
  })
  .strict();

export const mulmoImageAssetSchema = z.union([
  mulmoMarkdownMediaSchema,
  mulmoWebMediaSchema,
  mulmoPdfMediaSchema,
  mulmoImageMediaSchema,
  mulmoSvgMediaSchema,
  mulmoMovieMediaSchema,
  mulmoTextSlideMediaSchema,
  mulmoChartMediaSchema,
  mulmoMermaidMediaSchema,
  mulmoHtmlTailwindMediaSchema,
  mulmoBeatReferenceMediaSchema,
  mulmoVoiceOverMediaSchema,
  mulmoVisionMediaSchema,
  mulmoSlideMediaSchema,
  mulmoRemotionMediaSchema,
]);

const mulmoAudioMediaSchema = z
  .object({
    type: z.literal("audio"),
    source: mediaSourceSchema,
  })
  .strict();

const mulmoMidiMediaSchema = z
  .object({
    type: z.literal("midi"),
    source: z.string(), // TODO: define it later
  })
  .strict();

const mulmoJingleScriptAudioSchema = z
  .object({
    type: z.literal("jinglescript"),
    score: z
      .record(z.string(), z.unknown())
      .describe(
        "JingleScript score (format jinglescript/1) rendered as this beat's voice instead of TTS, e.g. a track sung with `sing` (NEUTRINO). The beat's text stays the words (captions, avatar lip sync)",
      ),
  })
  .strict();

export const mulmoAudioAssetSchema = z.union([mulmoAudioMediaSchema, mulmoMidiMediaSchema, mulmoJingleScriptAudioSchema]);

const imageIdSchema = z.string();

// Sentinel for movieParams.firstFrameImageName / lastFrameImageName: "this beat's own generated image".
export const BEAT_IMAGE_SENTINEL = "$beatImage";

// imageRefs keys may not start with "$": that prefix is reserved for sentinels like $beatImage.
const imageRefKeySchema = imageIdSchema.refine((key) => !key.startsWith("$"), { message: 'image keys must not start with the reserved prefix "$"' });

export const mulmoImageReferenceSchema = z
  .object({
    name: imageIdSchema.optional().describe("An imageRefs key to use as a reference image"),
    source: mediaSourceSchema.optional().describe("Direct source (path/url) to use as a reference image"),
    label: z.string().optional().describe("Role of this reference (e.g. 'the firefighter Travis Kane'), injected into the prompt as a preamble"),
  })
  .strict()
  .refine((ref) => (ref.name === undefined) !== (ref.source === undefined), { message: "specify exactly one of name or source" });

export const mulmoImagePromptMediaSchema = z
  .object({
    type: z.literal(ImageMediaType.ImagePrompt),
    prompt: z.string().min(1),
    canvasSize: z.object({ width: z.number(), height: z.number() }).strict().optional(),
    referenceImageName: imageIdSchema.optional().describe("Reference another imageRefs key as input for image generation. Sugar for references[0].name"),
    referenceImage: mediaSourceSchema.optional().describe("Direct source (path/url/base64) as reference image for generation. Sugar for references[0].source"),
    references: z.array(mulmoImageReferenceSchema).optional().describe("Reference images (by imageRefs key or direct source) with optional role labels"),
  })
  .strict();

export const mulmoImageParamsImagesValueSchema = z.union([
  mulmoImageMediaSchema,
  mulmoImagePromptMediaSchema,
  mulmoMovieMediaSchema,
  mulmoMoviePromptMediaSchema,
]);
export const mulmoImageParamsImagesSchema = z.record(imageRefKeySchema, mulmoImageParamsImagesValueSchema);
export const mulmoFillOptionSchema = z
  .object({
    style: z.enum(["aspectFit", "aspectFill"]).optional().default("aspectFit"),
  })
  .describe("How to handle aspect ratio differences between image and canvas");

export const text2ImageProviderSchema = z.enum(Object.keys(provider2ImageAgent) as [string, ...string[]]).optional();

// NOTE: This is for UI only. (until we figure out how to use it in mulmoImageParamsSchema)
export const mulmoOpenAIImageModelSchema = z
  .object({
    provider: z.literal("openai"),
    model: z.enum(provider2ImageAgent["openai"].models as [string, ...string[]]).optional(),
    quality: z.enum(["low", "medium", "high", "auto"]).optional(),
  })
  .strict();

// NOTE: This is for UI only. (until we figure out how to use it in mulmoImageParamsSchema)
export const mulmoGoogleImageModelSchema = z
  .object({
    provider: z.literal("google"),
    model: z.enum(provider2ImageAgent["google"].models as [string, ...string[]]).optional(),
  })
  .strict();

export const mulmoBeatImageParamsSchema = z
  .object({
    provider: text2ImageProviderSchema, // has no default value (do not change it)
    model: z.string().optional(), // default: provider specific
    quality: z.string().optional(), // optional image quality (model specific)
    style: z.string().optional(), // optional image style
    moderation: z.string().optional(), // optional image style
    baseURL: z.string().optional(), // Azure/custom endpoint URL
    apiVersion: z.string().optional(), // Azure API version (e.g., "2025-04-01-preview")
    vertexai_project: z.string().optional(), // Google Cloud Project ID for Vertex AI
    vertexai_location: z.string().optional(), // Vertex AI location (default: us-central1)
  })
  .strict();

export const mulmoImageParamsSchema = mulmoBeatImageParamsSchema
  .extend({
    images: mulmoImageParamsImagesSchema.optional(),
    backgroundImage: backgroundImageSchema,
    concurrency: z.number().int().positive().optional().describe("Max concurrent image generation requests"),
  })
  .strict();

export const textSlideParamsSchema = z
  .object({
    cssStyles: stringOrStringArray,
  })
  .strict();

export const mulmoSlideParamsSchema = z
  .object({
    theme: slideThemeSchema,
    branding: slideBrandingSchema.optional(),
  })
  .strict();

export const beatAudioParamsSchema = z
  .object({
    padding: z.number().optional().describe("Padding between beats"), // seconds
    movieVolume: z.number().min(0).max(1).optional().describe("Audio volume of the imported or generated movie"),
  })
  .strict();

export const mulmoHtmlImageParamsSchema = z
  .object({
    model: z.string().optional(), // default: provider specific
  })
  .strict();

// Note: we can't extend beatAudioParamsSchema because it has padding as optional
export const audioParamsSchema = z
  .object({
    padding: z.number().optional().default(0.3).describe("Padding between beats"), // seconds
    introPadding: z.number().optional().default(1.0).describe("Padding at the beginning of the audio"), // seconds
    closingPadding: z
      .number()
      .optional()
      .default(0.8)
      .describe("Padding before the last beat (typically the closing credit). For padding after the last beat, use outroPadding"), // seconds
    outroPadding: z
      .number()
      .optional()
      .default(1.0)
      .describe(
        "Padding after the last beat, at the very end of the audio where the BGM fades out (distinct from closingPadding, which comes before the last beat)",
      ), // seconds
    bgm: mediaSourceSchema.optional(),
    bgmVolume: z.number().optional().default(0.2).describe("Volume of the background music"),
    audioVolume: z.number().optional().default(1.0).describe("Volume of the audio"),
    suppressSpeech: z.boolean().optional().default(false).describe("Suppress speech generation"),
    movieVolume: z.number().min(0).max(1).optional().describe("Default movie audio volume for all beats"),
    ttsVolume: z.number().min(0).max(2).optional().describe("TTS narration volume before mixing with BGM/movie audio"),
    ducking: z
      .object({
        ratio: z.number().min(0).max(1).optional().describe("Movie volume ratio during TTS beats (default 0.3)"),
      })
      .optional()
      .describe("Auto-reduce movie audio when TTS is playing"),
    concurrency: z.number().int().positive().optional().describe("Max concurrent TTS generation requests"),
  })
  .strict();

export const htmlPromptParamsSchema = z
  .object({
    systemPrompt: z.string().optional().default(""),
    prompt: z.string().min(1),
    data: z.any().optional(),
    images: z.record(z.string(), z.any()).optional(),
  })
  .strict();

export const text2MovieProviderSchema = z.enum(Object.keys(provider2MovieAgent) as [string, ...string[]]);
export const text2SoundEffectProviderSchema = z.enum(Object.keys(provider2SoundEffectAgent) as [string, ...string[]]).default(defaultProviders.soundEffect);

export const mulmoSoundEffectParamsSchema = z.object({
  provider: text2SoundEffectProviderSchema.optional(),
  model: z.string().optional(), // default: provider specific
});

export const mulmoLipSyncParamsSchema = z.object({
  provider: z.string().optional(), // lip sync provider
  model: z.string().optional(), // default: provider specific
});

export const mulmoTransitionSchema = z.object({
  type: z.enum([
    "fade",
    "slideout_left",
    "slideout_right",
    "slideout_up",
    "slideout_down",
    "slidein_left",
    "slidein_right",
    "slidein_up",
    "slidein_down",
    "wipeleft",
    "wiperight",
    "wipeup",
    "wipedown",
    "wipetl",
    "wipetr",
    "wipebl",
    "wipebr",
  ]),
  duration: z.number().min(0).max(2).optional().default(0.3), // transition duration in seconds
});

export const movieReferenceImageSchema = z.object({
  imageName: imageIdSchema.describe("Reference an imageRefs key"),
  referenceType: z.enum(["ASSET", "STYLE"]).describe("ASSET: scene/object/character, STYLE: aesthetics/lighting"),
});

export const mulmoMovieParamsSchema = z.object({
  provider: text2MovieProviderSchema.optional(),
  model: z.string().optional(),
  fillOption: mulmoFillOptionSchema.optional(), // for movie.ts
  transition: mulmoTransitionSchema.optional(), // for movie.ts
  filters: z.array(mulmoVideoFilterSchema).optional(), // for movie.ts
  vertexai_project: z.string().optional(), // Google Cloud Project ID for Vertex AI
  vertexai_location: z.string().optional(), // Vertex AI location (default: us-central1)
  firstFrameImageName: imageIdSchema
    .optional()
    .describe("Reference an imageRefs key for the first frame (image-to-video input), or '$beatImage' for the beat's own generated image"),
  lastFrameImageName: imageIdSchema
    .optional()
    .describe("Reference an imageRefs key for the last frame (image-to-video interpolation), or '$beatImage' for the beat's own generated image"),
  frameFillColor: z
    .string()
    .regex(/^(#|0x)?[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$|^[a-zA-Z]+$/, "must be a hex color ('#RRGGBB[AA]', '0x' or no prefix) or a color name")
    .optional()
    .describe("Fill color used when padding firstFrame/lastFrame reference images to the canvas aspect ratio (e.g. '#F7F6F4'). Default: black"),
  referenceImages: z
    .array(movieReferenceImageSchema)
    .optional()
    .describe("Style/asset reference images (Veo 3.1). Mutually exclusive with imageName/lastFrameImageName"),
  concurrency: z.number().int().positive().optional().describe("Max concurrent movie generation requests"),
  generateAudio: z.boolean().optional().describe("Request audio generation in the video (model-dependent)"),
});

export const mulmoBeatSoundEffectSchema = z
  .object({
    source: z
      .discriminatedUnion("kind", [
        z.object({ kind: z.literal("url"), url: URLStringSchema }).strict(),
        z.object({ kind: z.literal("path"), path: z.string().min(1) }).strict(),
        z
          .object({
            kind: z.literal("jinglescript"),
            score: z.record(z.string(), z.unknown()).describe("JingleScript score (format jinglescript/1), rendered to audio when the audio is generated"),
          })
          .strict(),
      ])
      .describe("Audio file of the sound effect (url or path), or a JingleScript score to synthesize"),
    startAt: z
      .number()
      .min(0)
      .optional()
      .default(0)
      .describe(
        "Seconds from when the beat appears on screen (the same clock as its html animation) at which the sound effect plays. The first beat's narration starts audioParams.introPadding later",
      ),
    volume: z
      .number()
      .min(0)
      .max(4)
      .optional()
      .default(1.0)
      .describe(
        "Volume of the sound effect. 1.0 is the gain of the narration at its default volume; audioParams.audioVolume and ttsVolume do not affect sound effects",
      ),
    duration: z
      .number()
      .positive()
      .optional()
      .describe("Maximum play length in seconds; the effect is cut (with a short fade-out) after it. Default: the whole file, even past the end of the beat"),
    loop: z
      .boolean()
      .optional()
      .describe("Repeat the effect until duration, or until the beat leaves the screen when duration is not set (e.g. a ticking clock)"),
  })
  .strict();

export const mulmoBeatSchema = z
  .object({
    speaker: speakerIdSchema.optional(),
    text: z.string().optional().default("").describe("Text to be spoken. If empty, the audio is not generated."),
    texts: z.array(z.string()).optional().describe("Manually split texts for captions. Takes precedence over text for caption display."),
    id: z.string().optional().describe("Unique identifier for the beat."),
    description: z.string().optional(),
    image: mulmoImageAssetSchema.optional(),
    audio: mulmoAudioAssetSchema.optional(),
    duration: z.number().optional().describe("Duration of the beat. Used only when the text is empty"),

    imageParams: mulmoBeatImageParamsSchema.optional(), // beat specific parameters
    audioParams: beatAudioParamsSchema.optional(), // beat specific parameters
    movieParams: mulmoMovieParamsSchema
      .extend({
        speed: z.number().optional().describe("Speed of the video. 1.0 is normal speed. 0.5 is half speed. 2.0 is double speed."), // for movie.ts
      })
      .optional(),
    soundEffectParams: mulmoSoundEffectParamsSchema.optional(),
    lipSyncParams: mulmoLipSyncParamsSchema.optional(),
    avatarParams: mulmoAvatarParamsSchema.optional(),
    htmlImageParams: mulmoHtmlImageParamsSchema.optional(),
    speechOptions: speechOptionsSchema.optional(),
    textSlideParams: textSlideParamsSchema.optional(),
    captionParams: mulmoCaptionParamsSchema.optional(),
    images: mulmoImageParamsImagesSchema
      .optional()
      .describe("Beat-local media references. Same schema as imageParams.images. Merged with global refs (local takes precedence)."),
    imageNames: z.array(imageRefKeySchema).optional(), // list of image names to use for image generation. The default is all images in the imageParams.images.
    imagePrompt: z.string().optional(),
    moviePrompt: z.string().optional(),
    soundEffectPrompt: z.string().optional(),
    soundEffects: z
      .array(mulmoBeatSoundEffectSchema)
      .optional()
      .describe("Sound effects mixed into the audio track during this beat. Multiple effects may overlap."),
    htmlPrompt: htmlPromptParamsSchema.optional(),
    enableLipSync: z.boolean().optional().describe("Enable lip sync generation for this beat"),
    hidden: z.boolean().optional().describe("Hide this beat from the presentation"),
  })
  .strict();

export const mulmoCanvasDimensionSchema = z
  .object({
    width: z.number(),
    height: z.number(),
  })
  .default({ width: 1280, height: 720 });

// export const voiceMapSchema = z.record(speakerIdSchema, z.string())

export const mulmoCastCreditSchema = z
  .object({
    version: z.literal(currentMulmoScriptVersion),
    credit: z.literal("closing").optional(),
  })
  .strict();

export const text2HtmlImageProviderSchema = z.enum(htmlLLMProvider as [string, ...string[]]).default(defaultProviders.text2Html);

// NOTE: This is UI only. (until we figure out how to use it in movieParamsSchema)
export const mulmoGoogleMovieModelSchema = z
  .object({
    provider: z.literal("google"),
    model: z.enum(provider2MovieAgent.google.models as [string, ...string[]]).optional(),
  })
  .strict();

// NOTE: This is UI only. (until we figure out how to use it in movieParamsSchema)
export const mulmoReplicateMovieModelSchema = z
  .object({
    provider: z.literal("replicate"),
    model: z.enum(provider2MovieAgent.replicate.models as [string, ...string[]]).optional(),
  })
  .strict();

export const mulmoPresentationStyleSchema = z.object({
  $mulmocast: mulmoCastCreditSchema,
  canvasSize: mulmoCanvasDimensionSchema, // has default value
  speechParams: mulmoSpeechParamsSchema,
  imageParams: mulmoImageParamsSchema.optional().default({
    provider: defaultProviders.text2image,
    images: {},
  }),
  movieParams: mulmoMovieParamsSchema.optional().default({
    provider: defaultProviders.text2movie,
  }),
  soundEffectParams: mulmoSoundEffectParamsSchema.optional().default({
    provider: defaultProviders.soundEffect,
  }),
  lipSyncParams: mulmoLipSyncParamsSchema.optional(),
  avatarParams: mulmoAvatarParamsSchema.optional(),
  htmlImageParams: mulmoHtmlImageParamsSchema
    .extend({
      provider: text2HtmlImageProviderSchema,
    })
    .optional(),
  // for textSlides
  textSlideParams: textSlideParamsSchema.optional(),
  // for slide plugin
  slideParams: mulmoSlideParamsSchema.optional(),
  // for remotion plugin
  remotionParams: mulmoRemotionParamsSchema.optional(),
  captionParams: mulmoCaptionParamsSchema.optional(),
  audioParams: audioParamsSchema.default({
    introPadding: 1.0,
    padding: 0.3,
    closingPadding: 0.8,
    outroPadding: 1.0,
    bgmVolume: 0.2,
    audioVolume: 1.0,
    suppressSpeech: false,
  }),
});

export const mulmoReferenceSchema = z.object({
  url: URLStringSchema,
  title: z.string().optional(),
  description: z.string().optional(),
  type: z
    .union([z.enum(["article", "paper", "image", "video", "audio"]), z.string()])
    .optional()
    .default("article"),
});

export const mulmoScriptSchema = mulmoPresentationStyleSchema
  .extend({
    title: z.string().optional(),
    description: z.string().optional(),
    references: z.array(mulmoReferenceSchema).optional(),
    lang: langSchema.optional().default("en"), // optional with default value "en"
    beats: z.array(mulmoBeatSchema).min(1),

    // TODO: Delete it later
    imagePath: z.string().optional(), // for keynote images movie ??

    // for debugging
    __test_invalid__: z.boolean().optional(),
  })
  .strict();

export const mulmoStudioBeatSchema = z
  .object({
    id: z.string().optional().describe("Unique identifier for the beat."),
    hash: z.string().optional(),
    duration: z.number().optional(),
    startAt: z.number().optional(),
    audioDuration: z.number().optional(),
    movieDuration: z.number().optional(),
    silenceDuration: z.number().optional(),
    hasMovieAudio: z.boolean().optional(),
    audioFile: z.string().optional(),
    imageFile: z.string().optional(), // path to the image
    movieFile: z.string().optional(), // path to the movie file
    soundEffectFile: z.string().optional(), // path to the sound effect file
    lipSyncFile: z.string().optional(), // path to the lip sync file
    captionFile: z.string().optional(), // path to the caption image (deprecated, use captionFiles)
    captionFiles: z
      .array(
        z.object({
          file: z.string(),
          startAt: z.number(), // absolute start time in seconds
          endAt: z.number(), // absolute end time in seconds
        }),
      )
      .optional(), // split caption images with timing
    htmlImageFile: z.string().optional(), // path to the html image
    markdown: z.string().optional(), // markdown string (alternative to image)
    html: z.string().optional(), // html string (alternative to image)
  })
  .strict();

export const mulmoStudioMultiLingualDataSchema = z.object({
  multiLingualTexts: multiLingualTextsSchema,
  cacheKey: z.string().optional(),
});

export const mulmoStudioMultiLingualArraySchema = z.array(mulmoStudioMultiLingualDataSchema).min(1);
export const mulmoStudioMultiLingualSchema = z.record(z.string(), mulmoStudioMultiLingualDataSchema);
export const mulmoStudioMultiLingualFileSchema = z.object({
  version: z.literal(currentMulmoScriptVersion),
  multiLingual: mulmoStudioMultiLingualSchema,
});

export const mulmoSessionStateSchema = z.object({
  inSession: z.object({
    audio: z.boolean(),
    image: z.boolean(),
    video: z.boolean(),
    multiLingual: z.boolean(),
    caption: z.boolean(),
    pdf: z.boolean(),
    markdown: z.boolean(),
    html: z.boolean(),
    viewer: z.boolean(),
  }),
  inBeatSession: z.object({
    audio: z.record(z.string(), z.boolean()),
    image: z.record(z.string(), z.boolean()),
    movie: z.record(z.string(), z.boolean()),
    multiLingual: z.record(z.string(), z.boolean()),
    caption: z.record(z.string(), z.boolean()),
    html: z.record(z.string(), z.boolean()),
    imageReference: z.record(z.string(), z.boolean()),
    soundEffect: z.record(z.string(), z.boolean()),
    lipSync: z.record(z.string(), z.boolean()),
  }),
});

export const mulmoAvatarTrackSchema = z
  .object({
    speaker: z.string(),
    file: z.string(), // see-through, avatar-sized video (WebM VP9 with alpha)
    width: z.number(), // the size it was rendered at, pixels
    height: z.number(),
    // where it is shown: absolute [start, end) seconds, and its place and size on the canvas in pixels
    placements: z.array(z.object({ start: z.number(), end: z.number(), x: z.number(), y: z.number(), width: z.number(), height: z.number() }).strict()),
  })
  .strict();

export const mulmoStudioSchema = z
  .object({
    script: mulmoScriptSchema,
    filename: z.string(),
    beats: z.array(mulmoStudioBeatSchema).min(1),
    avatarTracks: z.array(mulmoAvatarTrackSchema).optional(),
  })
  .strict();

export const mulmoPromptTemplateSchema = z
  .object({
    title: z.string(),
    description: z.string(),
    systemPrompt: z.string(),
    scriptName: z.string().optional(),
    presentationStyle: mulmoPresentationStyleSchema.optional(),
  })
  .strict();

export const mulmoPromptTemplateFileSchema = mulmoPromptTemplateSchema.extend({
  filename: z.string(),
});

export const mulmoStoryboardSceneSchema = z
  .object({
    description: z.string(),
    references: z.array(mulmoReferenceSchema).optional(),
  })
  .describe("A detailed description of the content of the scene, not the presentation style")
  .strict();

export const mulmoStoryboardSchema = z
  .object({
    title: z.string(),
    references: z.array(mulmoReferenceSchema).optional(),
    scenes: z.array(mulmoStoryboardSceneSchema),
  })
  .describe("A storyboard for a presentation, a story, a video, etc.")
  .strict();

export const urlsSchema = z.array(z.url({ message: "Invalid URL format" }));
