import { openAIAgent } from "@graphai/openai_agent";
import { OPENROUTER_BASE_URL } from "../types/provider2agent.js";
import { apiKeyMissingError } from "../utils/error_cause.js";

export const openRouterAgent: typeof openAIAgent = {
  ...openAIAgent,
  name: "openRouterAgent",
  environmentVariables: ["OPENROUTER_API_KEY"],
  agent: async (context) => {
    if (!context.config?.apiKey) {
      throw new Error("OpenRouter API key is required (OPENROUTER_API_KEY)", {
        cause: apiKeyMissingError("openRouterAgent", "scripting", "OPENROUTER_API_KEY"),
      });
    }
    return openAIAgent.agent({
      ...context,
      config: { ...context.config, baseURL: context.config.baseURL || OPENROUTER_BASE_URL },
    });
  },
};

export default openRouterAgent;
