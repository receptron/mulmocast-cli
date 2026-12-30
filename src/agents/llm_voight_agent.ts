import { openAIAgent } from "@graphai/openai_agent";
import { VOIGHT_BASE_URL } from "../types/provider2agent.js";
import { apiKeyMissingError } from "../utils/error_cause.js";

export const voightAgent: typeof openAIAgent = {
  ...openAIAgent,
  name: "voightAgent",
  environmentVariables: ["VOIGHT_API_KEY"],
  agent: async (context) => {
    if (!context.config?.apiKey) {
      throw new Error("Voight API key is required (VOIGHT_API_KEY)", {
        cause: apiKeyMissingError("voightAgent", "scripting", "VOIGHT_API_KEY"),
      });
    }
    return openAIAgent.agent({
      ...context,
      config: { ...context.config, baseURL: context.config.baseURL || VOIGHT_BASE_URL },
    });
  },
};

export default voightAgent;
