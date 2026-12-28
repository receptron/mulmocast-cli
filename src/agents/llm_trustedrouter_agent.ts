import { openAIAgent } from "@graphai/openai_agent";
import { TRUSTEDROUTER_BASE_URL } from "../types/provider2agent.js";
import { apiKeyMissingError } from "../utils/error_cause.js";

export const trustedRouterAgent: typeof openAIAgent = {
  ...openAIAgent,
  name: "trustedRouterAgent",
  environmentVariables: ["TRUSTEDROUTER_API_KEY"],
  agent: async (context) => {
    if (!context.config?.apiKey) {
      throw new Error("TrustedRouter API key is required (TRUSTEDROUTER_API_KEY)", {
        cause: apiKeyMissingError("trustedRouterAgent", "scripting", "TRUSTEDROUTER_API_KEY"),
      });
    }
    return openAIAgent.agent({
      ...context,
      config: { ...context.config, baseURL: context.config.baseURL || TRUSTEDROUTER_BASE_URL },
    });
  },
};

export default trustedRouterAgent;
