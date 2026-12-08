import fs from "fs";
import path from "path";
import { AgentFunction, AgentFunctionInfo, GraphAILogger } from "graphai";
import { OPENROUTER_BASE_URL, provider2ImageAgent } from "../types/provider2agent.js";
import { safeFetch, FETCH_API_TIMEOUT_MS, FETCH_DOWNLOAD_TIMEOUT_MS, type SafeFetchResponse } from "../utils/fetch.js";
import { getAspectRatio } from "../utils/utils.js";
import {
  apiKeyMissingError,
  agentGenerationError,
  agentIncorrectAPIKeyError,
  agentAPIRateLimitError,
  agentInvalidResponseError,
  hasCause,
  imageAction,
  imageFileTarget,
} from "../utils/error_cause.js";
import type { AgentBufferResult, OpenAIImageAgentParams, OpenAIImageAgentInputs, OpenAIImageAgentConfig } from "../types/agent.js";
import type { AgentUsage } from "../types/usage.js";

const OPENROUTER_ASPECT_RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"];

type OpenRouterImageResponse = {
  data?: Array<{ b64_json?: string; url?: string }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: { message?: string };
};

const mimeTypeForExtension = (ext: string): string => {
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "image/png";
};

const imageDataUrlFromPath = async (filePath: string): Promise<string> => {
  const mime = mimeTypeForExtension(path.extname(filePath).toLowerCase());
  const buffer = await fs.promises.readFile(filePath);
  return `data:${mime};base64,${buffer.toString("base64")}`;
};

const stripTrailingSlashes = (value: string): string => {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) {
    end -= 1;
  }
  return value.slice(0, end);
};

const buildOpenRouterImageRequest = async ({
  model,
  prompt,
  canvasSize,
  quality,
  referenceImages,
}: {
  model: string;
  prompt: string;
  canvasSize: { width: number; height: number };
  quality?: string;
  referenceImages?: string[] | null;
}) => {
  const inputReferences =
    referenceImages && referenceImages.length > 0
      ? await Promise.all(
          referenceImages.map(async (filePath) => ({
            type: "image_url" as const,
            image_url: { url: await imageDataUrlFromPath(filePath) },
          })),
        )
      : undefined;

  return {
    model,
    prompt,
    aspect_ratio: getAspectRatio(canvasSize, OPENROUTER_ASPECT_RATIOS),
    response_format: "b64_json",
    ...(quality && { quality }),
    ...(inputReferences && { input_references: inputReferences }),
  };
};

const extractOpenRouterErrorDetail = async (response: SafeFetchResponse): Promise<string> => {
  try {
    const text = await response.text();
    const parsed = JSON.parse(text) as { error?: { message?: unknown }; message?: unknown };
    if (typeof parsed?.error?.message === "string" && parsed.error.message) {
      return parsed.error.message;
    }
    if (typeof parsed?.message === "string" && parsed.message) {
      return parsed.message;
    }
    return text.slice(0, 300);
  } catch {
    return response.statusText;
  }
};

const throwHttpStatusError = (status: number, detail: string): never => {
  if (status === 401) {
    throw new Error("Failed to generate image: 401 Incorrect API key provided with OpenRouter", {
      cause: agentIncorrectAPIKeyError("imageOpenrouterAgent", imageAction, imageFileTarget),
    });
  }
  if (status === 429) {
    throw new Error("You exceeded your current OpenRouter quota", {
      cause: agentAPIRateLimitError("imageOpenrouterAgent", imageAction, imageFileTarget),
    });
  }
  const suffix = detail ? `: ${detail}` : "";
  throw new Error(`Failed to generate image with OpenRouter (HTTP ${status})${suffix}`, {
    cause: agentGenerationError("imageOpenrouterAgent", imageAction, imageFileTarget),
  });
};

const resolveImageBuffer = async (entry: { b64_json?: string; url?: string }, rawResponse: unknown): Promise<Buffer> => {
  if (entry.b64_json) {
    return Buffer.from(entry.b64_json, "base64");
  }
  if (entry.url) {
    const download = await safeFetch(entry.url, {}, FETCH_DOWNLOAD_TIMEOUT_MS);
    if (!download.ok) {
      throw new Error(`Failed to fetch ${entry.url}: ${download.status} ${download.statusText}`, {
        cause: agentGenerationError("imageOpenrouterAgent", imageAction, imageFileTarget),
      });
    }
    return Buffer.from(await download.arrayBuffer());
  }
  throw new Error(`OpenRouter image response missing b64_json and url: ${JSON.stringify(rawResponse)}`, {
    cause: agentInvalidResponseError("imageOpenrouterAgent", imageAction, imageFileTarget),
  });
};

const extractImageUsage = (payload: OpenRouterImageResponse, model: string): AgentUsage | undefined => {
  if (!payload.usage) return undefined;
  return {
    provider: "openrouter",
    model,
    inputTokens: payload.usage.prompt_tokens,
    outputTokens: payload.usage.completion_tokens,
    totalTokens: payload.usage.total_tokens,
  };
};

// https://openrouter.ai/docs/guides/overview/multimodal/image-generation
export const imageOpenrouterAgent: AgentFunction<OpenAIImageAgentParams, AgentBufferResult, OpenAIImageAgentInputs, OpenAIImageAgentConfig> = async ({
  namedInputs,
  params,
  config,
}) => {
  const { prompt, referenceImages } = namedInputs;
  const { canvasSize, quality } = params;
  const apiKey = config?.apiKey;
  if (!apiKey) {
    throw new Error("OpenRouter API key is required (OPENROUTER_API_KEY)", {
      cause: apiKeyMissingError("imageOpenrouterAgent", imageAction, "OPENROUTER_API_KEY"),
    });
  }

  const model = params.model ?? provider2ImageAgent.openrouter.defaultModel;
  const baseURL = stripTrailingSlashes(config?.baseURL || OPENROUTER_BASE_URL);
  const requestBody = await buildOpenRouterImageRequest({ model, prompt, canvasSize, quality, referenceImages });

  try {
    const response = await safeFetch(
      `${baseURL}/images`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      },
      FETCH_API_TIMEOUT_MS,
    );

    if (!response.ok) {
      const detail = await extractOpenRouterErrorDetail(response);
      throwHttpStatusError(response.status, detail);
    }

    const payload = (await response.json()) as OpenRouterImageResponse;
    const entry = payload.data?.[0];
    if (!entry) {
      throw new Error(`OpenRouter image response data is empty: ${JSON.stringify(payload)}`, {
        cause: agentInvalidResponseError("imageOpenrouterAgent", imageAction, imageFileTarget),
      });
    }

    const buffer = await resolveImageBuffer(entry, payload);
    return { buffer, usage: extractImageUsage(payload, model) };
  } catch (error) {
    GraphAILogger.info("Failed to generate image with OpenRouter:", (error as Error).message);
    if (hasCause(error) && error.cause) {
      throw error;
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to generate image with OpenRouter: ${detail}`, {
      cause: agentGenerationError("imageOpenrouterAgent", imageAction, imageFileTarget),
    });
  }
};

const imageOpenrouterAgentInfo: AgentFunctionInfo = {
  name: "imageOpenrouterAgent",
  agent: imageOpenrouterAgent,
  mock: imageOpenrouterAgent,
  samples: [],
  description: "OpenRouter Image agent",
  category: ["image"],
  author: "Receptron Team",
  repository: "https://github.com/receptron/mulmocast-cli/",
  license: "MIT",
  environmentVariables: ["OPENROUTER_API_KEY"],
};

export default imageOpenrouterAgentInfo;
