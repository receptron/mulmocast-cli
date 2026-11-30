import { AgentFunction, AgentFunctionInfo, assert, DefaultConfigData } from "graphai";
import { apiKeyMissingError, agentGenerationError } from "../utils/error_cause.js";

const KEENABLE_SEARCH_URL = "https://api.keenable.ai/v1/search";
const KEENABLE_SEARCH_TIMEOUT_MS = 60_000;

type KeenableSearchInputs = {
  query: string;
};

type KeenableSearchParams = {
  apiKey?: string;
  max_results?: number;
  mode?: "realtime" | "pro";
};

type KeenableSearchResult = { title: string; url: string; content: string; published_date?: string };

export type KeenableSearchResponse = {
  query: string;
  results: KeenableSearchResult[];
};

type KeenableApiResponse = {
  results?: { title?: string; url?: string; snippet?: string; published_at?: string }[];
};

const getKeenableApiKey = (params: KeenableSearchParams, config?: DefaultConfigData) => {
  if (params?.apiKey) {
    return params.apiKey;
  }
  if (config?.apiKey) {
    return config.apiKey;
  }
  return typeof process !== "undefined" ? process?.env?.KEENABLE_API_KEY : null;
};

// Keenable is the default search for deep research; Tavily is kept for setups
// that only have TAVILY_API_KEY, so they keep working unchanged.
export const researchSearchAgentName = (env: Record<string, string | undefined> = process.env) =>
  !env.KEENABLE_API_KEY && env.TAVILY_API_KEY ? "tavilySearchAgent" : "keenableSearchAgent";

// Results use the same { title, url, content } shape as tavilySearchAgent, so the
// two agents are interchangeable in a graph.
export const keenableSearchAgent: AgentFunction<KeenableSearchParams, KeenableSearchResponse, KeenableSearchInputs, DefaultConfigData> = async ({
  namedInputs,
  params,
  config,
}) => {
  const { query } = namedInputs;

  assert(!!query, "keenableSearchAgent: query is required! set inputs: { query: 'search terms' }");

  const apiKey = getKeenableApiKey(params, config);
  assert(
    !!apiKey,
    "Keenable API key is required. Please set the KEENABLE_API_KEY environment variable or provide it in params/config.",
    false,
    apiKeyMissingError("keenableSearchAgent", "search", "KEENABLE_API_KEY"),
  );

  try {
    const response = await fetch(KEENABLE_SEARCH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": String(apiKey) },
      body: JSON.stringify({ query, mode: params?.mode ?? "realtime", max_results: params?.max_results ?? 5 }),
      signal: AbortSignal.timeout(KEENABLE_SEARCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as KeenableApiResponse;
    const results = (data.results ?? []).map((result) => ({
      title: result.title ?? "",
      url: result.url ?? "",
      content: result.snippet ?? "",
      ...(result.published_at ? { published_date: result.published_at } : {}),
    }));
    return { query, results };
  } catch (error) {
    throw new Error(`Keenable search failed: ${error instanceof Error ? error.message : String(error)}`, {
      cause: agentGenerationError("keenableSearchAgent", "search", "searchResults"),
    });
  }
};

const keenableSearchAgentInfo: AgentFunctionInfo = {
  name: "keenableSearchAgent",
  agent: keenableSearchAgent,
  mock: keenableSearchAgent,
  params: {
    type: "object",
    properties: {
      apiKey: {
        type: "string",
        description: "Keenable API key",
      },
      max_results: {
        type: "number",
        description: "Maximum number of search results to return (default: 5)",
      },
      mode: {
        type: "string",
        enum: ["realtime", "pro"],
        description: "Search mode - realtime for the lowest latency (default), pro for higher-quality results",
      },
    },
  },
  inputs: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Search query string",
      },
    },
    required: ["query"],
  },
  output: {
    type: "object",
    properties: {
      query: { type: "string" },
      results: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            url: { type: "string" },
            content: { type: "string" },
            published_date: { type: "string" },
          },
          required: ["title", "url", "content"],
        },
      },
    },
    required: ["query", "results"],
  },
  samples: [],
  description: "Performs web searches using the Keenable Search API and returns results with titles, URLs and snippets.",
  category: ["search", "web"],
  author: "Receptron Team",
  repository: "https://github.com/receptron/mulmocast-cli/tree/main/src/agents/keenable_agent.ts",
  source: "https://github.com/receptron/mulmocast-cli/tree/main/src/agents/keenable_agent.ts",
  package: "@receptron/mulmocast-cli",
  license: "MIT",
  environmentVariables: ["KEENABLE_API_KEY"],
};

export default keenableSearchAgentInfo;
