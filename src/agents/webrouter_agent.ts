import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { AgentFunction, AgentFunctionInfo, assert } from "graphai";
import { z } from "zod";
import { agentGenerationError } from "../utils/error_cause.js";

// WebRouter (https://github.com/Nimbleway/webrouter) is an open source Python
// search router. This agent runs its CLI through uvx, so no npm dependency is
// added; only uv must be installed. It needs no API key: the child process
// gets a small allowlist of environment variables, so no provider key from the
// environment reaches it. Queries go to Nimble first, then to the next keyless
// backend in WebRouter's order when one fails or returns nothing.
const UVX_COMMAND = "uvx";
const WEBROUTER_PACKAGE = "webrouter>=0.19,<0.20";
const WEBROUTER_TIMEOUT_MS = 60_000;
const WEBROUTER_ENV_ALLOWLIST = [
  "PATH",
  "HOME",
  "TMPDIR",
  "TEMP",
  "TMP",
  "LANG",
  "LC_ALL",
  "SYSTEMROOT",
  // Windows: uv looks up its cache and managed Python here.
  "LOCALAPPDATA",
  "APPDATA",
  "USERPROFILE",
  "HTTPS_PROXY",
  "https_proxy",
  "HTTP_PROXY",
  "http_proxy",
  "ALL_PROXY",
  "all_proxy",
  "NO_PROXY",
  "no_proxy",
  "SSL_CERT_FILE",
  "UV_CACHE_DIR",
  "UV_PYTHON_INSTALL_DIR",
];
const ERROR_DETAIL_MAX_CHARS = 200;

type ProcessEnv = Record<string, string | undefined>;

type WebRouterSearchInputs = {
  query: string;
};

type WebRouterSearchParams = {
  max_results?: number;
};

type WebRouterSearchResult = { title: string; url: string; content: string; published_date?: string };

export type WebRouterSearchResponse = {
  query: string;
  results: WebRouterSearchResult[];
};

const webRouterCliResultSchema = z.object({
  title: z.string().nullish(),
  url: z.string().nullish(),
  description: z.string().nullish(),
  content: z.string().nullish(),
  published_date: z.string().nullish(),
});

const webRouterCliResponseSchema = z.object({
  results: z.array(webRouterCliResultSchema),
});

/** Copies only the allowlisted variables, so no API key reaches the CLI. */
export const webRouterEnv = (source: ProcessEnv = process.env): ProcessEnv => {
  const env: ProcessEnv = {};
  for (const name of WEBROUTER_ENV_ALLOWLIST) {
    if (source[name] !== undefined) {
      env[name] = source[name];
    }
  }
  return env;
};

// Run from the system temp directory, not the project, so the child doesn't start next to a project .env.
export const webRouterExecOptions = () => ({ cwd: tmpdir(), env: webRouterEnv(), timeout: WEBROUTER_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024 });

export const webRouterArgs = (query: string, maxResults: number): string[] => [
  "--python",
  ">=3.11",
  "--from",
  WEBROUTER_PACKAGE,
  "webrouter",
  "search",
  "-n",
  String(maxResults),
  "--no-data-apis",
  "--timeout",
  String(Math.floor(WEBROUTER_TIMEOUT_MS / 1000) - 5),
  "--",
  query,
];

export const parseWebRouterOutput = (query: string, stdout: string): WebRouterSearchResponse => {
  const parsed = webRouterCliResponseSchema.safeParse(JSON.parse(stdout));
  if (!parsed.success) {
    throw new Error(`Invalid WebRouter output: ${parsed.error.message}`);
  }
  const results = parsed.data.results
    .filter((result): result is typeof result & { url: string } => typeof result.url === "string" && /^https?:\/\//.test(result.url))
    .map((result) => ({
      title: result.title ?? "",
      url: result.url,
      content: result.description || result.content || "",
      ...(result.published_date ? { published_date: result.published_date } : {}),
    }));
  return { query, results };
};

const runWebRouter = (args: string[]): Promise<string> =>
  new Promise((resolve, reject) => {
    // uvx is installed per user (e.g. ~/.local/bin), so it is looked up on the user's PATH.
    // eslint-disable-next-line sonarjs/no-os-command-from-path
    execFile(UVX_COMMAND, args, webRouterExecOptions(), (error, stdout, stderr) => {
      if (error) {
        if ((error as { code?: unknown }).code === "ENOENT") {
          reject(new Error("WebRouter needs uv (uvx on the PATH): https://docs.astral.sh/uv/"));
          return;
        }
        const detail = String(stderr || error.message).trim();
        reject(new Error(detail.length > ERROR_DETAIL_MAX_CHARS ? `${detail.slice(0, ERROR_DETAIL_MAX_CHARS)}…` : detail));
        return;
      }
      resolve(stdout);
    });
  });

// Results use the same { title, url, content } shape as tavilySearchAgent, so the
// agents are interchangeable in a graph.
export const webRouterSearchAgent: AgentFunction<WebRouterSearchParams, WebRouterSearchResponse, WebRouterSearchInputs> = async ({ namedInputs, params }) => {
  const { query } = namedInputs;

  assert(!!query, "webRouterSearchAgent: query is required! set inputs: { query: 'search terms' }");

  try {
    const stdout = await runWebRouter(webRouterArgs(query, params?.max_results ?? 5));
    return parseWebRouterOutput(query, stdout);
  } catch (error) {
    throw new Error(`WebRouter search failed: ${error instanceof Error ? error.message : String(error)}`, {
      cause: agentGenerationError("webRouterSearchAgent", "search", "searchResults"),
    });
  }
};

const webRouterSearchAgentInfo: AgentFunctionInfo = {
  name: "webRouterSearchAgent",
  agent: webRouterSearchAgent,
  mock: webRouterSearchAgent,
  params: {
    type: "object",
    properties: {
      max_results: {
        type: "number",
        description: "Maximum number of search results to return (default: 5)",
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
  description: "Performs keyless web searches through the WebRouter CLI (run with uvx) and returns results with titles, URLs and snippets.",
  category: ["search", "web"],
  author: "Receptron Team",
  repository: "https://github.com/receptron/mulmocast-cli/tree/main/src/agents/webrouter_agent.ts",
  source: "https://github.com/receptron/mulmocast-cli/tree/main/src/agents/webrouter_agent.ts",
  package: "@receptron/mulmocast-cli",
  license: "MIT",
  environmentVariables: [],
};

export default webRouterSearchAgentInfo;
