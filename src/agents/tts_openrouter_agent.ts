import { GraphAILogger } from "graphai";
import type { AgentFunction, AgentFunctionInfo } from "graphai";
import { AuthenticationError, RateLimitError } from "openai";
import type { SpeechCreateParams } from "openai/resources/audio/speech";
import { OPENROUTER_BASE_URL, provider2TTSAgent } from "../types/provider2agent.js";
import { createOpenAIClient } from "../utils/openai_client.js";
import {
  apiKeyMissingError,
  agentIncorrectAPIKeyError,
  agentAPIRateLimitError,
  agentGenerationError,
  audioAction,
  audioFileTarget,
} from "../utils/error_cause.js";
import type { OpenAITTSAgentParams, AgentBufferResult, AgentTextInputs, AgentErrorResult, OpenAIImageAgentConfig } from "../types/agent.js";
import type { AgentUsage } from "../types/usage.js";

const buildTtsError = (error: unknown): Error => {
  if (error instanceof AuthenticationError) {
    return new Error("Failed to generate audio: 401 Incorrect API key provided with OpenRouter", {
      cause: agentIncorrectAPIKeyError("ttsOpenrouterAgent", audioAction, audioFileTarget),
    });
  }
  if (error instanceof RateLimitError) {
    return new Error("You exceeded your current OpenRouter quota", {
      cause: agentAPIRateLimitError("ttsOpenrouterAgent", audioAction, audioFileTarget),
    });
  }
  if (error && typeof error === "object" && "error" in error) {
    GraphAILogger.info("tts_openrouter_agent: ");
    GraphAILogger.info(error.error);
    return new Error("TTS OpenRouter Error: " + JSON.stringify(error.error, null, 2), {
      cause: agentGenerationError("ttsOpenrouterAgent", audioAction, audioFileTarget),
    });
  }
  const detail = error instanceof Error ? error.message : String(error);
  GraphAILogger.info("tts_openrouter_agent: ");
  GraphAILogger.info(detail);
  return new Error(`TTS OpenRouter Error: ${detail}`, {
    cause: agentGenerationError("ttsOpenrouterAgent", audioAction, audioFileTarget),
  });
};

// https://openrouter.ai/docs/guides/overview/multimodal/tts
export const ttsOpenrouterAgent: AgentFunction<OpenAITTSAgentParams, AgentBufferResult | AgentErrorResult, AgentTextInputs, OpenAIImageAgentConfig> = async ({
  namedInputs,
  params,
  config,
}) => {
  const { text } = namedInputs;
  const { model, voice, suppressError, instructions, speed } = params;
  const apiKey = config?.apiKey;
  if (!apiKey) {
    throw new Error("OpenRouter API key is required (OPENROUTER_API_KEY)", {
      cause: apiKeyMissingError("ttsOpenrouterAgent", audioAction, "OPENROUTER_API_KEY"),
    });
  }
  const baseURL = config?.baseURL || OPENROUTER_BASE_URL;
  const client = createOpenAIClient({ apiKey, baseURL });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120_000);

  try {
    // OpenRouter /audio/speech defaults to pcm; MulmoCast expects mp3 audio bytes.
    const ttsOptions: SpeechCreateParams & { response_format: "mp3" } = {
      model: model ?? provider2TTSAgent.openrouter.defaultModel,
      voice: voice ?? provider2TTSAgent.openrouter.defaultVoice,
      input: text,
      response_format: "mp3",
      ...(instructions && { instructions }),
      ...(speed && { speed }),
    };
    GraphAILogger.log("ttsOpenrouterOptions", ttsOptions);
    const response = await client.audio.speech.create(ttsOptions, { signal: controller.signal });
    const buffer = Buffer.from(await response.arrayBuffer());
    const usage: AgentUsage = {
      provider: "openrouter",
      model: ttsOptions.model,
      inputChars: text.length,
    };
    return { buffer, usage };
  } catch (error) {
    if (suppressError) {
      return { error };
    }
    GraphAILogger.error(error);
    throw buildTtsError(error);
  } finally {
    clearTimeout(timeoutId);
  }
};

const ttsOpenrouterAgentInfo: AgentFunctionInfo = {
  name: "ttsOpenrouterAgent",
  agent: ttsOpenrouterAgent,
  mock: ttsOpenrouterAgent,
  samples: [],
  description: "OpenRouter TTS agent",
  category: ["tts"],
  author: "Receptron Team",
  repository: "https://github.com/receptron/mulmocast-cli/",
  license: "MIT",
  environmentVariables: ["OPENROUTER_API_KEY"],
};

export default ttsOpenrouterAgentInfo;
