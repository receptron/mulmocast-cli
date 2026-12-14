import { openAIAgent } from "@graphai/openai_agent";
import { ATLARA_BASE_URL } from "../types/provider2agent.js";
import { apiKeyMissingError } from "../utils/error_cause.js";

export const atlaraAgent: typeof openAIAgent = {
  ...openAIAgent,
  name: "atlaraAgent",
  environmentVariables: ["ATLARA_API_KEY"],
  agent: async (context) => {
    if (!context.config?.apiKey) {
      throw new Error("Atlara API key is required (ATLARA_API_KEY)", {
        cause: apiKeyMissingError("atlaraAgent", "scripting", "ATLARA_API_KEY"),
      });
    }
    return openAIAgent.agent({
      ...context,
      config: { ...context.config, baseURL: context.config.baseURL || ATLARA_BASE_URL },
    });
  },
};

export default atlaraAgent;
