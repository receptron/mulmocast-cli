import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { assert, GraphAILogger, GraphAI } from "graphai";
import { textInputAgent } from "@graphai/input_agents";

import { consoleStreamDataAgentFilter } from "@graphai/stream_agent_filter/node";

import { openAIAgent } from "@graphai/openai_agent";

import * as agents from "@graphai/vanilla";

import tavilySearchAgent from "../agents/tavily_agent.js";
import keenableSearchAgent from "../agents/keenable_agent.js";
import webRouterSearchAgent from "../agents/webrouter_agent.js";
import { cliLoadingPlugin } from "../utils/plugins.js";
import { searchQueryPrompt, reflectionPrompt, finalAnswerPrompt } from "../utils/prompt.js";
import { createUsageCallback } from "../utils/usage_callback.js";
import type { UsageCollectorAPI } from "../types/usage.js";

dotenv.config({ quiet: true });

const vanillaAgents = agents.default ?? agents;

const agentHeader = "\x1b[34m● \x1b[0m\x1b[1mAgent\x1b[0m:\x1b[0m";

export type DeepResearchSearchAgentName = "keenableSearchAgent" | "tavilySearchAgent" | "webRouterSearchAgent";

/**
 * Opt-in Keenable: only when Tavily is unset, or `MULMO_DEEP_RESEARCH_SEARCH` forces a provider. Tavily is the default.
 * WebRouter needs no key, so it is used only when `MULMO_DEEP_RESEARCH_SEARCH=webrouter`.
 */
export const researchSearchAgentName = (env: Record<string, string | undefined> = process.env): DeepResearchSearchAgentName => {
  const explicit = env.MULMO_DEEP_RESEARCH_SEARCH?.toLowerCase();
  if (explicit === "keenable") {
    return "keenableSearchAgent";
  }
  if (explicit === "tavily") {
    return "tavilySearchAgent";
  }
  if (explicit === "webrouter") {
    return "webRouterSearchAgent";
  }
  if (env.KEENABLE_API_KEY && !env.TAVILY_API_KEY) {
    return "keenableSearchAgent";
  }
  return "tavilySearchAgent";
};

const deepResearchSearchValues = ["keenable", "tavily", "webrouter"];

export const assertDeepResearchSearchKeys = (env: Record<string, string | undefined> = process.env) => {
  const explicit = env.MULMO_DEEP_RESEARCH_SEARCH?.toLowerCase();
  if (explicit && !deepResearchSearchValues.includes(explicit)) {
    assert(
      false,
      `Unknown MULMO_DEEP_RESEARCH_SEARCH value "${env.MULMO_DEEP_RESEARCH_SEARCH}". Use "keenable", "tavily" or "webrouter", or leave it unset (Tavily is the default).`,
    );
  }
  if (explicit === "webrouter") {
    // Keyless: WebRouter only needs uv (uvx) on the PATH, checked when a search runs.
    return;
  }
  const hasKeenable = !!env.KEENABLE_API_KEY;
  const hasTavily = !!env.TAVILY_API_KEY;
  if (!hasKeenable && !hasTavily) {
    assert(
      false,
      "Deep research web search requires TAVILY_API_KEY (default) or KEENABLE_API_KEY (used when Tavily is not set, or when MULMO_DEEP_RESEARCH_SEARCH=keenable), or MULMO_DEEP_RESEARCH_SEARCH=webrouter (keyless, needs uv).",
    );
  }
  const agent = researchSearchAgentName(env);
  if (agent === "keenableSearchAgent") {
    assert(hasKeenable, "KEENABLE_API_KEY is required for Keenable web search in deep research.");
  } else {
    assert(hasTavily, "TAVILY_API_KEY is required for Tavily web search in deep research.");
  }
};

const graphData = {
  version: 0.5,
  nodes: {
    maxRetries: {
      value: 0,
    },
    userInput: {
      agent: "textInputAgent",
      params: {
        message: "You:",
        required: true,
      },
    },
    startMessage: {
      agent: "consoleAgent",
      inputs: {
        text: `\n${agentHeader} It takes a few minutes to gather resources, analyze data, and create a report.`,
        userInput: ":userInput.text",
      },
    },
    deepResearch: {
      agent: "nestedAgent",
      inputs: {
        userInput: ":userInput.text",
        maxRetries: ":maxRetries",
        startMessage: ":startMessage",
      },
      graph: {
        loop: {
          while: ":continue",
        },
        nodes: {
          searchResults: {
            value: [],
            update: ":reducer.array",
          },
          followUpQueries: {
            value: [],
            update: ":reflectionAgent.follow_up_queries",
          },
          counter: {
            value: 0,
            update: ":counter.add(1)",
          },
          searchQueryAgent: {
            agent: "openAIAgent",
            inputs: {
              model: "gpt-4o-mini",
              system: "You are a professional research assistant. Based on the user's inquiry, return the search query to be used for the search engine.",
              prompt: searchQueryPrompt("${:userInput}", "${:followUpQueries.join(,)}"),
            },
            params: {
              tool_choice: "auto",
              tools: [
                {
                  type: "function",
                  function: {
                    name: "search_query",
                    description: "Return the search queries to be used for the search engine.",
                    parameters: {
                      type: "object",
                      properties: {
                        queries: {
                          type: "array",
                          items: {
                            type: "string",
                            description: "A search query to be used for the search engine.",
                          },
                          description: "An array of search queries to be used for the search engine.",
                        },
                        research_topic: {
                          type: "string",
                          description: "The topic of the research. This is used to filter the search results.",
                        },
                        analysis_plan: {
                          type: "string",
                          description:
                            "A detailed plan for analyzing the research topic, including main areas to investigate, key factors, and specific aspects that need deeper investigation",
                        },
                      },
                      required: ["queries", "research_topic", "analysis_plan"],
                    },
                  },
                },
              ],
            },
            output: {
              queries: ".tool.arguments.queries",
              research_topic: ".tool.arguments.research_topic",
              analysis_plan: ".tool.arguments.analysis_plan",
            },
          },
          logSearchQuery: {
            agent: "consoleAgent",
            inputs: {
              text: "\n" + agentHeader + " ${:searchQueryAgent.analysis_plan}",
            },
          },
          mapSearchAgent: {
            agent: "mapAgent",
            inputs: {
              rows: ":searchQueryAgent.queries",
            },
            params: {
              compositeResult: true,
            },
            graph: {
              nodes: {
                webSearchAgent: {
                  agent: "webSearchAgent",
                  inputs: {
                    query: ":row",
                  },
                  params: {
                    max_results: 3,
                  },
                },
                result: {
                  agent: "copyAgent",
                  inputs: {
                    results: ":webSearchAgent.results",
                  },
                  params: {
                    namedKey: "results",
                  },
                  isResult: true,
                },
                logSearchStatus: {
                  agent: ({ result }: { result: { title: string; url: string }[] }) => {
                    GraphAILogger.info(result.map((r) => `- [${r.title}](${r.url})`).join("\n"));
                  },
                  inputs: {
                    result: ":result",
                  },
                },
              },
            },
          },
          extractResults: {
            agent: "copyAgent",
            inputs: {
              results: ":mapSearchAgent.result.flat()",
            },
            params: {
              namedKey: "results",
            },
          },
          reflectionAgent: {
            agent: "openAIAgent",
            inputs: {
              model: "gpt-4o-mini",
              system:
                "You are a professional research assistant. Based on the user's inquiry and the search results, return the sufficiency of information, knowledge gaps, and follow-up queries as a function call.",
              prompt: reflectionPrompt("${:searchQueryAgent.research_topic}", "${:reducer.array.toJSON()}"),
            },
            params: {
              tool_choice: "auto",
              tools: [
                {
                  type: "function",
                  function: {
                    name: "research_sufficiency",
                    description: "Return whether the information is sufficient, any knowledge gaps, and follow-up queries for the user's inquiry.",
                    parameters: {
                      type: "object",
                      properties: {
                        is_sufficient: {
                          type: "boolean",
                          description: "Whether the information is sufficient",
                        },
                        knowledge_gap: {
                          type: "string",
                          description: "Summary of missing knowledge or information",
                        },
                        follow_up_queries: {
                          type: "array",
                          items: {
                            type: "string",
                            description: "Additional questions to investigate (up to 3 maximum)",
                          },
                        },
                      },
                      required: ["is_sufficient", "knowledge_gap", "follow_up_queries"],
                    },
                  },
                },
              ],
            },
            output: {
              is_sufficient: ".tool.arguments.is_sufficient",
              knowledge_gap: ".tool.arguments.knowledge_gap",
              follow_up_queries: ".tool.arguments.follow_up_queries",
            },
          },
          reducer: {
            agent: "pushAgent",
            inputs: {
              array: ":searchResults",
              items: ":extractResults",
            },
          },
          continue: {
            agent: ({
              is_sufficient,
              knowledge_gap,
              counter,
              maxRetries,
            }: {
              is_sufficient: boolean;
              knowledge_gap: string;
              counter: number;
              maxRetries: number;
            }) => {
              if (is_sufficient || counter >= maxRetries - 1) {
                GraphAILogger.info(`\n${agentHeader} All necessary information has been gathered. Preparing comprehensive report.`);
                return false;
              }
              GraphAILogger.info(`\n${agentHeader} ${knowledge_gap}`);
              return true;
            },
            inputs: {
              is_sufficient: ":reflectionAgent.is_sufficient",
              knowledge_gap: ":reflectionAgent.knowledge_gap",
              counter: ":counter",
              maxRetries: ":maxRetries",
            },
          },
          finalAnswer: {
            agent: "openAIAgent",
            unless: ":continue",
            inputs: {
              model: "gpt-4o-mini",
              system: "You are a professional research assistant. Based on the user's inquiry and the search results, return the final answer.",
              prompt: finalAnswerPrompt("${:userInput}", "${:searchResults.toJSON()}", "${:searchQueryAgent.research_topic}"),
            },
            isResult: true,
          },
        },
      },
    },
    writeResult: {
      agent: "consoleAgent",
      inputs: {
        text: "\n------Answer------\n\n${:deepResearch.finalAnswer.text}\n",
      },
    },
  },
};

export const deepResearch = async (usageCollector?: UsageCollectorAPI) => {
  assertDeepResearchSearchKeys();
  const searchAgents = { keenableSearchAgent, tavilySearchAgent, webRouterSearchAgent };
  const webSearchAgent = searchAgents[researchSearchAgentName()];

  const agentFilters = [
    {
      name: "consoleStreamDataAgentFilter",
      agent: consoleStreamDataAgentFilter,
      nodeIds: ["chatAgent"],
    },
  ];

  const graph = new GraphAI(graphData, { ...vanillaAgents, openAIAgent, textInputAgent, webSearchAgent }, { agentFilters });

  graph.injectValue("maxRetries", 3);
  graph.registerCallback(cliLoadingPlugin({ nodeId: "searchQueryAgent", message: "Generating search queries..." }));
  graph.registerCallback(cliLoadingPlugin({ nodeId: "reflectionAgent", message: "Analyzing search results..." }));
  graph.registerCallback(cliLoadingPlugin({ nodeId: "webSearchAgent", message: "Searching..." }));
  graph.registerCallback(cliLoadingPlugin({ nodeId: "finalAnswer", message: "Generating final answer..." }));
  graph.registerCallback(createUsageCallback(usageCollector));

  GraphAILogger.info(`${agentHeader} What would you like to know?\n`);
  await graph.run();
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  void deepResearch();
}
