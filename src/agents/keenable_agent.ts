import { AgentFunction, AgentFunctionInfo, assert, DefaultConfigData } from "graphai";
import { z } from "zod";
import { apiKeyMissingError, agentGenerationError } from "../utils/error_cause.js";

const KEENABLE_SEARCH_URL = "https://api.keenable.ai/v1/search";
const KEENABLE_SEARCH_TIMEOUT_MS = 60_000;
const HTTP_ERROR_BODY_MAX_CHARS = 200;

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

const keenableApiResultSchema = z.object({
  title: z.string().optional(),
  url: z.string().optional(),
  snippet: z.string().optional(),
  published_at: z.string().optional(),
});

const keenableApiResponseSchema = z.object({
  results: z.array(keenableApiResultSchema).optional(),
});

const parseKeenableApiResponse = (data: unknown) => {
  const parsed = keenableApiResponseSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Invalid Keenable API response: ${parsed.error.message}`);
  }
  return parsed.data;
};

const formatHttpError = async (response: Response) => {
  let body: string;
  try {
    body = (await response.text()).trim();
  } catch {
    body = "";
  }
  const detail = body.length > HTTP_ERROR_BODY_MAX_CHARS ? `${body.slice(0, HTTP_ERROR_BODY_MAX_CHARS)}…` : body;
  return detail ? `HTTP ${response.status}: ${detail}` : `HTTP ${response.status}`;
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
    const requestBody: { query: string; max_results: number; mode?: "realtime" | "pro" } = {
      query,
      max_results: params?.max_results ?? 5,
    };
    if (params?.mode !== undefined) {
      requestBody.mode = params.mode;
    }

    const response = await fetch(KEENABLE_SEARCH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": String(apiKey) },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(KEENABLE_SEARCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(await formatHttpError(response));
    }
    const data = parseKeenableApiResponse(await response.json());
    const results = (data.results ?? [])
      .filter((result): result is typeof result & { url: string } => typeof result.url === "string" && result.url.length > 0)
      .map((result) => ({
        title: result.title ?? "",
        url: result.url,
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
        description: "Search mode - pro for higher-quality results (Keenable API default), realtime for lowest latency",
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
  samples: [
    {
      inputs: {
        query: "latest AI developments 2024",
      },
      params: {
        max_results: 3,
        mode: "pro",
      },
      result: {
        query: "latest AI developments 2024",
        results: [
          {
            title: "Major AI Breakthroughs in 2024",
            url: "https://example.com/ai-2024",
            content: "The year 2024 has seen significant advances in artificial intelligence...",
          },
        ],
      },
    },
  ],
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
