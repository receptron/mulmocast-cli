import fs from "fs";
import { AgentFunction, AgentFunctionInfo, GraphAILogger } from "graphai";
import { z } from "zod";
import { OPENROUTER_BASE_URL, provider2ImageAgent, getMaxImageReferenceImages } from "../types/provider2agent.js";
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

export type RouterImageAgentFunction = AgentFunction<OpenAIImageAgentParams, AgentBufferResult, OpenAIImageAgentInputs, OpenAIImageAgentConfig>;

// What differs between the routers that serve OpenRouter's image API.
export type RouterImageSpec = {
  provider: "openrouter" | "trustedrouter";
  label: string;
  agentName: string;
  keyName: string;
  baseURL: string;
  aspectRatios: string[];
  extraBody?: Record<string, string>;
  extraHeaders?: Record<string, string>;
};

const openRouterImageSpec: RouterImageSpec = {
  provider: "openrouter",
  label: "OpenRouter",
  agentName: "imageOpenrouterAgent",
  keyName: "OPENROUTER_API_KEY",
  baseURL: OPENROUTER_BASE_URL,
  aspectRatios: ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"],
  extraBody: { response_format: "b64_json" },
};

const openRouterErrorSchema = z.object({
  error: z.object({ message: z.string().optional() }).optional(),
  message: z.string().optional(),
});

const openRouterImageResponseSchema = z.object({
  data: z.array(
    z.object({
      b64_json: z.string().optional(),
      url: z.string().optional(),
    }),
  ),
  usage: z
    .object({
      prompt_tokens: z.number().optional(),
      completion_tokens: z.number().optional(),
      total_tokens: z.number().optional(),
      cost: z.number().optional(),
    })
    .optional(),
});

type OpenRouterImageResponse = z.infer<typeof openRouterImageResponseSchema>;

const detectMimeFromBytes = (buffer: Uint8Array, agentName: string): string => {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (buffer.length >= 12 && String.fromCharCode(...buffer.slice(0, 4)) === "RIFF" && String.fromCharCode(...buffer.slice(8, 12)) === "WEBP") {
    return "image/webp";
  }
  if (buffer.length >= 6 && String.fromCharCode(...buffer.slice(0, 6)) === "GIF89a") {
    return "image/gif";
  }
  if (buffer.length >= 6 && String.fromCharCode(...buffer.slice(0, 6)) === "GIF87a") {
    return "image/gif";
  }
  throw new Error("Unsupported or unrecognized reference image format", {
    cause: agentGenerationError(agentName, imageAction, imageFileTarget),
  });
};

const imageDataUrlFromPath = async (filePath: string, agentName: string): Promise<string> => {
  const buffer = await fs.promises.readFile(filePath);
  const mime = detectMimeFromBytes(buffer, agentName);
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
  spec,
  model,
  prompt,
  canvasSize,
  quality,
  referenceImages,
}: {
  spec: RouterImageSpec;
  model: string;
  prompt: string;
  canvasSize: { width: number; height: number };
  quality?: string;
  referenceImages?: string[] | null;
}) => {
  const limit = getMaxImageReferenceImages(spec.provider, model) ?? 10;
  const selectedReferences = referenceImages?.slice(0, limit);
  const inputReferences =
    selectedReferences && selectedReferences.length > 0
      ? await Promise.all(
          selectedReferences.map(async (filePath) => ({
            type: "image_url",
            image_url: { url: await imageDataUrlFromPath(filePath, spec.agentName) },
          })),
        )
      : undefined;

  return {
    model,
    prompt,
    aspect_ratio: getAspectRatio(canvasSize, spec.aspectRatios),
    ...spec.extraBody,
    ...(quality && { quality }),
    ...(inputReferences && { input_references: inputReferences }),
  };
};

const extractOpenRouterErrorDetail = async (response: SafeFetchResponse): Promise<string> => {
  try {
    const text = await response.text();
    const parsed = openRouterErrorSchema.safeParse(JSON.parse(text));
    if (parsed.success) {
      if (parsed.data.error?.message) return parsed.data.error.message;
      if (parsed.data.message) return parsed.data.message;
    }
    return text.slice(0, 300);
  } catch {
    return response.statusText;
  }
};

const throwHttpStatusError = ({ label, agentName }: RouterImageSpec, status: number, detail: string): never => {
  if (status === 401) {
    throw new Error(`Failed to generate image: 401 Incorrect API key provided with ${label}`, {
      cause: agentIncorrectAPIKeyError(agentName, imageAction, imageFileTarget),
    });
  }
  if (status === 429) {
    throw new Error(`You exceeded your current ${label} quota`, {
      cause: agentAPIRateLimitError(agentName, imageAction, imageFileTarget),
    });
  }
  const suffix = detail ? `: ${detail}` : "";
  throw new Error(`Failed to generate image with ${label} (HTTP ${status})${suffix}`, {
    cause: agentGenerationError(agentName, imageAction, imageFileTarget),
  });
};

const resolveImageBuffer = async ({ label, agentName }: RouterImageSpec, entry: { b64_json?: string; url?: string }, rawResponse: unknown): Promise<Buffer> => {
  if (entry.b64_json) {
    return Buffer.from(entry.b64_json, "base64");
  }
  if (entry.url) {
    const download = await safeFetch(entry.url, {}, FETCH_DOWNLOAD_TIMEOUT_MS);
    if (!download.ok) {
      throw new Error(`Failed to fetch ${entry.url}: ${download.status} ${download.statusText}`, {
        cause: agentGenerationError(agentName, imageAction, imageFileTarget),
      });
    }
    return Buffer.from(await download.arrayBuffer());
  }
  throw new Error(`${label} image response missing b64_json and url: ${JSON.stringify(rawResponse)}`, {
    cause: agentInvalidResponseError(agentName, imageAction, imageFileTarget),
  });
};

const extractImageUsage = (provider: RouterImageSpec["provider"], payload: OpenRouterImageResponse, model: string): AgentUsage | undefined => {
  if (!payload.usage) return undefined;
  return {
    provider,
    model,
    inputTokens: payload.usage.prompt_tokens,
    outputTokens: payload.usage.completion_tokens,
    totalTokens: payload.usage.total_tokens,
    ...(payload.usage.cost !== undefined && { costUSD: payload.usage.cost }),
  };
};

const isStructuredAgentCause = (cause: unknown): boolean =>
  typeof cause === "object" && cause !== null && "type" in cause && typeof cause.type === "string" && "action" in cause && typeof cause.action === "string";

const formatErrorDetail = (error: unknown): string => {
  if (!(error instanceof Error)) return String(error);
  const causeCode = error.cause && typeof error.cause === "object" && "code" in error.cause ? String(error.cause.code) : "";
  return causeCode ? `${error.message} (${causeCode})` : error.message;
};

export const runRouterImageAgent = async (
  spec: RouterImageSpec,
  { namedInputs, params, config }: Pick<Parameters<RouterImageAgentFunction>[0], "namedInputs" | "params" | "config">,
): Promise<AgentBufferResult> => {
  const { label, agentName, keyName } = spec;
  const { prompt, referenceImages } = namedInputs;
  const { canvasSize, quality } = params;
  const apiKey = config?.apiKey;
  if (!apiKey) {
    throw new Error(`${label} API key is required (${keyName})`, {
      cause: apiKeyMissingError(agentName, imageAction, keyName),
    });
  }

  const model = params.model ?? provider2ImageAgent[spec.provider].defaultModel;
  const baseURL = stripTrailingSlashes(config?.baseURL || spec.baseURL);

  try {
    const requestBody = await buildOpenRouterImageRequest({ spec, model, prompt, canvasSize, quality, referenceImages });
    const response = await safeFetch(
      `${baseURL}/images`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...spec.extraHeaders,
        },
        body: JSON.stringify(requestBody),
      },
      FETCH_API_TIMEOUT_MS,
    );

    if (!response.ok) {
      const detail = await extractOpenRouterErrorDetail(response);
      throwHttpStatusError(spec, response.status, detail);
    }

    const parsed = openRouterImageResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new Error(`Invalid ${label} image response: ${parsed.error.message}`, {
        cause: agentInvalidResponseError(agentName, imageAction, imageFileTarget),
      });
    }

    const entry = parsed.data.data[0];
    if (!entry) {
      throw new Error(`${label} image response data is empty: ${JSON.stringify(parsed.data)}`, {
        cause: agentInvalidResponseError(agentName, imageAction, imageFileTarget),
      });
    }

    const buffer = await resolveImageBuffer(spec, entry, parsed.data);
    return { buffer, usage: extractImageUsage(spec.provider, parsed.data, model) };
  } catch (error) {
    const detail = formatErrorDetail(error);
    GraphAILogger.info(`Failed to generate image with ${label}:`, detail);
    if (hasCause(error) && isStructuredAgentCause(error.cause)) {
      throw error;
    }
    throw new Error(`Failed to generate image with ${label}: ${detail}`, {
      cause: agentGenerationError(agentName, imageAction, imageFileTarget),
    });
  }
};

// https://openrouter.ai/docs/guides/overview/multimodal/image-generation
export const imageOpenrouterAgent: RouterImageAgentFunction = async (context) => runRouterImageAgent(openRouterImageSpec, context);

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
