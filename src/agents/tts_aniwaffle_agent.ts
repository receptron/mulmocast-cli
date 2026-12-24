import { GraphAILogger } from "graphai";
import type { AgentFunction, AgentFunctionInfo } from "graphai";
import { z } from "zod";
import { provider2TTSAgent } from "../types/provider2agent.js";
import {
  apiKeyMissingError,
  agentIncorrectAPIKeyError,
  agentAPIRateLimitError,
  agentGenerationError,
  agentInvalidResponseError,
  audioAction,
  audioFileTarget,
} from "../utils/error_cause.js";
import type { AniwaffleTTSAgentParams, AgentBufferResult, AgentTextInputs, AgentErrorResult, AgentConfig } from "../types/agent.js";
import type { AgentUsage } from "../types/usage.js";
import { safeFetch, FETCH_API_TIMEOUT_MS, type SafeFetchResponse } from "../utils/fetch.js";

const ERROR_TEXT_MAX_CHARS = 300;
// https://aniwaffle.com/docs/api-reference#limits
const FREE_PLAN_MAX_CHARS = 500;

const aniwaffleErrorSchema = z.object({ code: z.string().optional(), detail: z.string().nullish() });

// https://aniwaffle.com/docs/emotion-tags
const PAIRED_TAGS = "happy|sad|angry|afraid|disgusted|surprised|embarrassed|aroused|whispering|shouting|center|(?:left|right):(?:near|far)";
const SOUND_TAGS = "sighing|gasping|panting|sniffing|laughing|groaning|crying|coughing|licking";
// An escape, a tag, or a single character that needs an escape.
const MARKUP = new RegExp(String.raw`\\[<>[\]\\]|</?(?:${PAIRED_TAGS})>|\[(?:${SOUND_TAGS})\]|[<[\\]`, "g");

// The API refuses the whole line at a tag it does not know, so "press [Enter]" is sent as "press \[Enter]".
const escapeText = (text: string) => text.replace(MARKUP, (markup) => (markup.length === 1 ? `\\${markup}` : markup));

const errorText = async (response: SafeFetchResponse, apiKey: string): Promise<string> => {
  const body = await response.json().catch(() => undefined);
  const { code, detail } = aniwaffleErrorSchema.safeParse(body).data ?? {};
  return [response.status, code, detail]
    .filter(Boolean)
    .join(" ")
    .replaceAll(apiKey, "***")
    .replace(/\p{Cc}+/gu, " ")
    .slice(0, ERROR_TEXT_MAX_CHARS);
};

const buildHttpError = async (response: SafeFetchResponse, apiKey: string, input: string): Promise<Error> => {
  const causes: Record<number, typeof agentGenerationError> = { 401: agentIncorrectAPIKeyError, 429: agentAPIRateLimitError };
  const buildCause = causes[response.status] ?? agentGenerationError;
  // Text over the Free plan's limit is answered like a low balance, so name the other possible reason.
  const isLong = response.status === 402 && [...input].length > FREE_PLAN_MAX_CHARS;
  const hint = isLong ? ` If this is a Free workspace, the beat may be over its limit of ${FREE_PLAN_MAX_CHARS} characters.` : "";
  return new Error(`Aniwaffle API error: ${await errorText(response, apiKey)}${hint}`, {
    cause: buildCause("ttsAniwaffleAgent", audioAction, audioFileTarget),
  });
};

// Only a code (ENOTFOUND, ECONNREFUSED, ...) or fixed words, because the messages of HTTP libraries can quote the request.
const networkErrorText = (error: unknown): string => {
  if (!(error instanceof Error)) return "no valid answer";
  // The wording of safeFetch.
  if (error.message.startsWith("Fetch timeout")) return `no answer after ${FETCH_API_TIMEOUT_MS / 1000} seconds`;
  const code = error.cause instanceof Error && "code" in error.cause ? String(error.cause.code) : "";
  return /^[A-Z][A-Z0-9_]{2,40}$/.test(code) ? code : "no valid answer";
};

const requestSpeech = async (apiKey: string, body: Record<string, string>): Promise<SafeFetchResponse> => {
  try {
    return await safeFetch(
      "https://aniwaffle.com/v1/audio/speech",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "X-Aniwaffle-Client": "mulmocast/1",
        },
        body: JSON.stringify(body),
        redirect: "error",
      },
      FETCH_API_TIMEOUT_MS,
    );
  } catch (error) {
    throw new Error(`TTS Aniwaffle Error: request failed (${networkErrorText(error)})`, {
      cause: agentGenerationError("ttsAniwaffleAgent", audioAction, audioFileTarget),
    });
  }
};

// https://aniwaffle.com/docs/openai-compatible
export const ttsAniwaffleAgent: AgentFunction<AniwaffleTTSAgentParams, AgentBufferResult | AgentErrorResult, AgentTextInputs, AgentConfig> = async ({
  namedInputs,
  params,
  config,
}) => {
  const { text } = namedInputs;
  const { model, voice, suppressError } = params;

  const apiKey = config?.apiKey;
  if (!apiKey) {
    throw new Error("Aniwaffle API key is required (ANIWAFFLE_API_KEY)", {
      cause: apiKeyMissingError("ttsAniwaffleAgent", audioAction, "ANIWAFFLE_API_KEY"),
    });
  }
  if (!/^[\x21-\x7e]+$/.test(apiKey)) {
    throw new Error("Aniwaffle API key has a space, a line break or another character that no key has (ANIWAFFLE_API_KEY)", {
      cause: agentIncorrectAPIKeyError("ttsAniwaffleAgent", audioAction, audioFileTarget),
    });
  }

  const { defaultModel, defaultVoice } = provider2TTSAgent.aniwaffle;
  // The API answers any other name with the workspace's default model instead of an error.
  if (model !== undefined && !model.startsWith("waffle:")) {
    throw new Error(`Aniwaffle has no model "${model}". Use a name that starts with "waffle:", or leave out "model" for ${defaultModel}.`, {
      cause: agentGenerationError("ttsAniwaffleAgent", audioAction, audioFileTarget),
    });
  }

  const requestBody = {
    model: model ?? defaultModel,
    voice: voice ?? defaultVoice,
    input: escapeText(text),
    response_format: "mp3",
  };

  try {
    const response = await requestSpeech(apiKey, requestBody);
    if (!response.ok) {
      throw await buildHttpError(response, apiKey, requestBody.input);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    // Older workspaces can get WAV here. ffmpeg reads the content, not the file name.
    if (buffer.length === 0 || !response.headers.get("content-type")?.startsWith("audio/")) {
      throw new Error("TTS Aniwaffle Error: No audio data in response", {
        cause: agentInvalidResponseError("ttsAniwaffleAgent", audioAction, audioFileTarget),
      });
    }

    // Billed by audio duration. The header is absent when the final charge is not known yet.
    const costHeader = response.headers.get("x-cost-usd");
    const costUSD = costHeader ? Number(costHeader) : NaN;
    const usage: AgentUsage = {
      provider: "aniwaffle",
      model: requestBody.model,
      inputChars: text.length,
      ...(Number.isFinite(costUSD) && { costUSD }),
    };
    return { buffer, usage };
  } catch (error) {
    if (suppressError) {
      return { error };
    }
    GraphAILogger.error(error);
    throw error;
  }
};

const ttsAniwaffleAgentInfo: AgentFunctionInfo = {
  name: "ttsAniwaffleAgent",
  agent: ttsAniwaffleAgent,
  mock: ttsAniwaffleAgent,
  samples: [],
  description: "Aniwaffle TTS agent",
  category: ["tts"],
  author: "Receptron Team",
  repository: "https://github.com/receptron/mulmocast-cli/",
  license: "MIT",
  environmentVariables: ["ANIWAFFLE_API_KEY"],
};

export default ttsAniwaffleAgentInfo;
