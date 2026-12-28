import { GraphAI, GraphAILogger, graphDataLatestVersion } from "graphai";
import { getReferenceImagePath } from "../utils/file.js";

import { imageGraphOption } from "./graph_option.js";
import { createUsageCallback } from "../utils/usage_callback.js";
import { MulmoPresentationStyleMethods, MulmoMediaSourceMethods, MulmoImagePromptMediaMethods } from "../methods/index.js";
import {
  MulmoStudioContext,
  MulmoStudioBeat,
  MulmoBeat,
  MulmoImagePromptMedia,
  MulmoMoviePromptMedia,
  MulmoMediaSource,
  MulmoImageParamsImagesValue,
  ImageMediaType,
  MulmoCanvasDimension,
} from "../types/index.js";
import type { ResolvedImageReference } from "../methods/mulmo_image_prompt_media.js";

import {
  imageOpenaiAgent,
  imageOpenrouterAgent,
  imageTrustedrouterAgent,
  mediaMockAgent,
  imageGenAIAgent,
  imageReplicateAgent,
  movieGenAIAgent,
  movieReplicateAgent,
} from "../agents/index.js";
import { agentGenerationError, imageReferenceAction, imageFileTarget, movieFileTarget } from "../utils/error_cause.js";

export type { ResolvedImageReference } from "../methods/mulmo_image_prompt_media.js";

type ImageAgentInfo = ReturnType<typeof MulmoPresentationStyleMethods.getImageAgentInfo>;
type MovieAgentInfo = ReturnType<typeof MulmoPresentationStyleMethods.getMovieAgentInfo>;

// Reference media are generated outside the beat graphs, so they must carry the same params the beats do.
export const referenceImageGraphParams = (imageAgentInfo: ImageAgentInfo, canvasSize: MulmoCanvasDimension) => ({
  model: imageAgentInfo.imageParams.model,
  moderation: imageAgentInfo.imageParams.moderation,
  canvasSize,
  quality: imageAgentInfo.imageParams.quality,
  vertexai_project: imageAgentInfo.imageParams.vertexai_project,
  vertexai_location: imageAgentInfo.imageParams.vertexai_location,
});

export const referenceMovieGraphParams = (movieAgentInfo: MovieAgentInfo, canvasSize: MulmoCanvasDimension) => ({
  model: movieAgentInfo.movieParams.model,
  canvasSize,
  generateAudio: movieAgentInfo.movieParams.generateAudio,
  vertexai_project: movieAgentInfo.movieParams.vertexai_project,
  vertexai_location: movieAgentInfo.movieParams.vertexai_location,
});

// Resolve the normalized reference list to local file paths (with labels), in reference order.
// imageKey is the imageRefs key of the image being generated (used for warnings and url
// download file naming). A named reference that is missing from imageRefs warns and is
// skipped (existing behavior).
const resolveImageReferences = async (
  context: MulmoStudioContext,
  imageKey: string,
  image: MulmoImagePromptMedia,
  imageRefs?: Record<string, string>,
): Promise<ResolvedImageReference[] | undefined> => {
  const imageReferences = MulmoImagePromptMediaMethods.getReferences(image);
  const resolved = await Promise.all(
    imageReferences.map(async (ref, i): Promise<ResolvedImageReference | undefined> => {
      if (ref.name !== undefined) {
        const path = imageRefs?.[ref.name];
        if (!path) {
          GraphAILogger.warn(`imagePrompt "${imageKey}": reference "${ref.name}" not found in imageRefs — generating without this reference`);
          return undefined;
        }
        return { path, label: ref.label };
      }
      if (ref.source !== undefined) {
        // The legacy referenceImage keeps the bare imageKey so url downloads reuse their historical cache file name.
        const sourceKey = ref.legacy ? imageKey : `${imageKey}_ref${i}`;
        return { path: await MulmoMediaSourceMethods.imageReference(ref.source, context, sourceKey), label: ref.label };
      }
      return undefined;
    }),
  );
  const references = resolved.filter((ref) => ref !== undefined);
  return references.length > 0 ? references : undefined;
};

// public api
// Application may call this function directly to generate reference image.
export const generateReferenceImage = async (inputs: {
  context: MulmoStudioContext;
  key: string;
  index: number;
  image: MulmoImagePromptMedia;
  referenceImagePath?: string; // sugar for references: [{ path: referenceImagePath }]
  references?: ResolvedImageReference[];
  force?: boolean;
}) => {
  const { context, key, index, image, referenceImagePath, force } = inputs;
  const imagePath = getReferenceImagePath(context, key, "png");
  // generate image
  const imageAgentInfo = MulmoPresentationStyleMethods.getImageAgentInfo(context.presentationStyle);
  const references = MulmoImagePromptMediaMethods.limitReferences(
    inputs.references ?? (referenceImagePath ? [{ path: referenceImagePath }] : undefined),
    imageAgentInfo,
    key,
  );
  const preamble = MulmoImagePromptMediaMethods.buildReferencePreamble((references ?? []).map((ref) => ref.label));
  const prompt = `${preamble}${image.prompt}\n${imageAgentInfo.imageParams.style || ""}`;
  GraphAILogger.info(`Generating reference image for ${key}: ${prompt}`);
  const referenceImages = references ? references.map((ref) => ref.path) : undefined;
  const image_graph_data = {
    version: graphDataLatestVersion,
    nodes: {
      imageGenerator: {
        agent: imageAgentInfo.agent,
        retry: 2,
        inputs: {
          media: "image",
          prompt,
          referenceImages,
          cache: {
            force: [context.force, force ?? false],
            file: imagePath,
            index,
            id: key,
            mulmoContext: context,
            sessionType: "imageReference",
          },
        },
        params: referenceImageGraphParams(imageAgentInfo, image.canvasSize ?? context.presentationStyle.canvasSize),
      },
    },
  };

  try {
    const options = await imageGraphOption(context);
    const graph = new GraphAI(
      image_graph_data,
      { imageGenAIAgent, imageOpenaiAgent, imageOpenrouterAgent, imageTrustedrouterAgent, mediaMockAgent, imageReplicateAgent },
      options,
    );
    graph.registerCallback(createUsageCallback(context));
    await graph.run<{ output: MulmoStudioBeat[] }>();
    return imagePath;
  } catch (error) {
    GraphAILogger.error(error);
    throw new Error(`generateReferenceImage: generate error: key=${key}`, {
      cause: agentGenerationError(imageAgentInfo.agent, imageReferenceAction, imageFileTarget),
    });
  }
};

export type MediaRefs = {
  imageRefs: Record<string, string>;
  movieRefs: Record<string, string>;
};

export const getMediaRefs = async (context: MulmoStudioContext): Promise<MediaRefs> => {
  const images = context.presentationStyle.imageParams?.images;
  if (!images) {
    return { imageRefs: {}, movieRefs: {} };
  }
  const imageRefs: Record<string, string> = {};
  const movieRefs: Record<string, string> = {};

  // Stage 1: resolve non-referencing entries (image, imagePrompt without named references, movie)
  await Promise.all(
    Object.keys(images)
      .sort()
      .map(async (key, index) => {
        const image = images[key];
        if (image.type === ImageMediaType.ImagePrompt && !MulmoImagePromptMediaMethods.hasNamedReference(image)) {
          const references = await resolveImageReferences(context, key, image);
          imageRefs[key] = await generateReferenceImage({ context, key, index, image, references, force: false });
        } else if (image.type === ImageMediaType.Image) {
          imageRefs[key] = await MulmoMediaSourceMethods.imageReference(image.source, context, key);
        } else if (image.type === ImageMediaType.Movie) {
          movieRefs[key] = await resolveMovieReference(image, context, key);
        }
      }),
  );

  // Stage 2: resolve imagePrompt with named references (depends on Stage 1 results)
  await Promise.all(
    Object.keys(images)
      .sort()
      .map(async (key, index) => {
        const image = images[key];
        if (image.type === ImageMediaType.ImagePrompt && MulmoImagePromptMediaMethods.hasNamedReference(image)) {
          const references = await resolveImageReferences(context, key, image, imageRefs);
          imageRefs[key] = await generateReferenceImage({ context, key, index, image, references, force: false });
        }
      }),
  );

  return { imageRefs, movieRefs };
};

const resolveMovieReference = async (media: { source: MulmoMediaSource }, context: MulmoStudioContext, key: string) => {
  return MulmoMediaSourceMethods.imageReference(media.source, context, key);
};

const generateReferenceMovie = async (inputs: {
  context: MulmoStudioContext;
  key: string;
  index: number;
  moviePrompt: MulmoMoviePromptMedia;
  imagePath?: string;
}) => {
  const { context, key, index, moviePrompt, imagePath } = inputs;
  const moviePath = getReferenceImagePath(context, key, "mp4");
  const movieAgentInfo = MulmoPresentationStyleMethods.getMovieAgentInfo(context.presentationStyle);
  GraphAILogger.info(`Generating reference movie for ${key}: ${moviePrompt.prompt}`);
  const movie_graph_data = {
    version: graphDataLatestVersion,
    nodes: {
      movieGenerator: {
        agent: movieAgentInfo.agent,
        inputs: {
          media: "movie",
          prompt: moviePrompt.prompt,
          imagePath: imagePath ?? null,
          movieFile: moviePath,
          cache: {
            force: [context.force],
            file: moviePath,
            index,
            id: key,
            mulmoContext: context,
            sessionType: "imageReference",
          },
        },
        params: referenceMovieGraphParams(movieAgentInfo, context.presentationStyle.canvasSize),
      },
    },
  };

  try {
    const options = await imageGraphOption(context);
    const graph = new GraphAI(movie_graph_data, { movieGenAIAgent, movieReplicateAgent, mediaMockAgent }, options);
    graph.registerCallback(createUsageCallback(context));
    await graph.run<{ output: MulmoStudioBeat[] }>();
    return moviePath;
  } catch (error) {
    GraphAILogger.error(error);
    throw new Error(`generateReferenceMovie: generate error: key=${key}`, {
      cause: agentGenerationError(movieAgentInfo.agent, imageReferenceAction, movieFileTarget),
    });
  }
};

const resolveLocalRefs = async (
  context: MulmoStudioContext,
  images: Record<string, MulmoImageParamsImagesValue>,
  beatIndex: number,
  globalImageRefs: Record<string, string>,
) => {
  const localImageRefs: Record<string, string> = {};
  const localMovieRefs: Record<string, string> = {};

  // Stage 1: image, imagePrompt (without named references), movie (parallel)
  await Promise.all(
    Object.keys(images)
      .sort()
      .map(async (key, i) => {
        const entry = images[key];
        if (entry.type === ImageMediaType.ImagePrompt && !MulmoImagePromptMediaMethods.hasNamedReference(entry)) {
          const references = await resolveImageReferences(context, key, entry);
          localImageRefs[key] = await generateReferenceImage({
            context,
            key,
            index: beatIndex * 100 + i,
            image: entry,
            references,
          });
        } else if (entry.type === ImageMediaType.Image) {
          localImageRefs[key] = await MulmoMediaSourceMethods.imageReference(entry.source, context, key);
        } else if (entry.type === ImageMediaType.Movie) {
          localMovieRefs[key] = await resolveMovieReference(entry, context, key);
        }
      }),
  );

  // Stage 2: imagePrompt with named references (depends on Stage 1)
  const combinedImageRefsForImagePrompt = { ...globalImageRefs, ...localImageRefs };
  await Promise.all(
    Object.keys(images)
      .sort()
      .map(async (key, i) => {
        const entry = images[key];
        if (entry.type === ImageMediaType.ImagePrompt && MulmoImagePromptMediaMethods.hasNamedReference(entry)) {
          const references = await resolveImageReferences(context, key, entry, combinedImageRefsForImagePrompt);
          localImageRefs[key] = await generateReferenceImage({
            context,
            key,
            index: beatIndex * 100 + i,
            image: entry,
            references,
          });
        }
      }),
  );

  // Stage 3: moviePrompt (imageName references imageRefs only)
  const combinedImageRefs = { ...globalImageRefs, ...localImageRefs };
  await Promise.all(
    Object.keys(images)
      .sort()
      .map(async (key, i) => {
        const entry = images[key];
        if (entry.type === ImageMediaType.MoviePrompt) {
          const refImagePath = entry.imageName ? combinedImageRefs[entry.imageName] : undefined;
          localMovieRefs[key] = await generateReferenceMovie({
            context,
            key,
            index: beatIndex * 100 + i,
            moviePrompt: entry,
            imagePath: refImagePath,
          });
        }
      }),
  );

  return { localImageRefs, localMovieRefs };
};

export const resolveBeatLocalRefs = async (namedInputs: {
  context: MulmoStudioContext;
  beat: MulmoBeat;
  index: number;
  imageRefs: Record<string, string>;
  movieRefs: Record<string, string>;
}): Promise<MediaRefs> => {
  const { context, beat, index, imageRefs, movieRefs } = namedInputs;
  const images = beat.images;
  if (!images) {
    return { imageRefs, movieRefs };
  }

  const { localImageRefs, localMovieRefs } = await resolveLocalRefs(context, images, index, imageRefs);
  return {
    imageRefs: { ...imageRefs, ...localImageRefs },
    movieRefs: { ...movieRefs, ...localMovieRefs },
  };
};

/** @deprecated Use getMediaRefs instead */
export const getImageRefs = async (context: MulmoStudioContext) => {
  const { imageRefs } = await getMediaRefs(context);
  return imageRefs;
};
