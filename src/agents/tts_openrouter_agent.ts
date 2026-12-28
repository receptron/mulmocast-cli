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

export type RouterTtsAgentFunction = AgentFunction<OpenAITTSAgentParams, AgentBufferResult | AgentErrorResult, AgentTextInputs, OpenAIImageAgentConfig>;

// What differs between the routers that serve OpenRouter's speech API.
export type RouterTtsSpec = {
  provider: "openrouter" | "trustedrouter";
  label: string;
  agentName: string;
  keyName: string;
  baseURL: string;
  supportsInstructions: boolean;
  extraHeaders?: Record<string, string>;
};

const openRouterTtsSpec: RouterTtsSpec = {
  provider: "openrouter",
  label: "OpenRouter",
  agentName: "ttsOpenrouterAgent",
  keyName: "OPENROUTER_API_KEY",
  baseURL: OPENROUTER_BASE_URL,
  supportsInstructions: true,
};

const buildTtsError = ({ provider, label, agentName }: RouterTtsSpec, error: unknown): Error => {
  if (error instanceof AuthenticationError) {
    return new Error(`Failed to generate audio: 401 Incorrect API key provided with ${label}`, {
      cause: agentIncorrectAPIKeyError(agentName, audioAction, audioFileTarget),
    });
  }
  if (error instanceof RateLimitError) {
    return new Error(`You exceeded your current ${label} quota`, {
      cause: agentAPIRateLimitError(agentName, audioAction, audioFileTarget),
    });
  }
  if (error && typeof error === "object" && "error" in error) {
    GraphAILogger.info(`tts_${provider}_agent: `);
    GraphAILogger.info(error.error);
    return new Error(`TTS ${label} Error: ` + JSON.stringify(error.error, null, 2), {
      cause: agentGenerationError(agentName, audioAction, audioFileTarget),
    });
  }
  const detail = error instanceof Error ? error.message : String(error);
  GraphAILogger.info(`tts_${provider}_agent: `);
  GraphAILogger.info(detail);
  return new Error(`TTS ${label} Error: ${detail}`, {
    cause: agentGenerationError(agentName, audioAction, audioFileTarget),
  });
};

export const runRouterTtsAgent = async (
  spec: RouterTtsSpec,
  { namedInputs, params, config }: Pick<Parameters<RouterTtsAgentFunction>[0], "namedInputs" | "params" | "config">,
): Promise<AgentBufferResult | AgentErrorResult> => {
  const { provider, label, agentName, keyName, supportsInstructions } = spec;
  const { text } = namedInputs;
  const { model, voice, suppressError, instructions, speed } = params;
  const apiKey = config?.apiKey;
  if (!apiKey) {
    throw new Error(`${label} API key is required (${keyName})`, {
      cause: apiKeyMissingError(agentName, audioAction, keyName),
    });
  }
  const baseURL = config?.baseURL || spec.baseURL;
  const client = createOpenAIClient({ apiKey, baseURL, defaultHeaders: spec.extraHeaders });
  if (instructions && !supportsInstructions) {
    GraphAILogger.warn(`${label} speech does not take instructions; ignoring them`);
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120_000);

  try {
    // /audio/speech defaults to pcm; MulmoCast expects mp3 audio bytes.
    const ttsOptions: SpeechCreateParams & { response_format: "mp3" } = {
      model: model ?? provider2TTSAgent[provider].defaultModel,
      voice: voice ?? provider2TTSAgent[provider].defaultVoice,
      input: text,
      response_format: "mp3",
      ...(instructions && supportsInstructions && { instructions }),
      ...(speed && { speed }),
    };
    GraphAILogger.log(`${agentName} options`, ttsOptions);
    const response = await client.audio.speech.create(ttsOptions, { signal: controller.signal });
    const buffer = Buffer.from(await response.arrayBuffer());
    const usage: AgentUsage = {
      provider,
      model: ttsOptions.model,
      inputChars: text.length,
    };
    return { buffer, usage };
  } catch (error) {
    if (suppressError) {
      return { error };
    }
    GraphAILogger.error(error);
    throw buildTtsError(spec, error);
  } finally {
    clearTimeout(timeoutId);
  }
};

// https://openrouter.ai/docs/guides/overview/multimodal/tts
export const ttsOpenrouterAgent: RouterTtsAgentFunction = async (context) => runRouterTtsAgent(openRouterTtsSpec, context);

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
