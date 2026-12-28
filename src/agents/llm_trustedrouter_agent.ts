import { openAIAgent } from "@graphai/openai_agent";
// The copy @graphai/openai_agent throws from, as in actions/images.ts.
import { AuthenticationError, RateLimitError } from "openai/index.js";
import { TRUSTEDROUTER_BASE_URL } from "../types/provider2agent.js";
import { apiKeyMissingError, agentIncorrectAPIKeyError, agentAPIRateLimitError, imageAction, imageFileTarget } from "../utils/error_cause.js";

// The image step reports the SDK's own errors as OpenAI's, so name TrustedRouter here. Only that step reads the cause.
const nameTrustedRouter = (error: unknown): unknown => {
  if (error instanceof AuthenticationError) {
    return new Error("401 Incorrect API key provided with TrustedRouter", {
      cause: agentIncorrectAPIKeyError("trustedRouterAgent", imageAction, imageFileTarget),
    });
  }
  if (error instanceof RateLimitError) {
    return new Error("You exceeded your current TrustedRouter quota", {
      cause: agentAPIRateLimitError("trustedRouterAgent", imageAction, imageFileTarget),
    });
  }
  return error;
};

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
    try {
      return await openAIAgent.agent({
        ...context,
        config: { ...context.config, baseURL: context.config.baseURL || TRUSTEDROUTER_BASE_URL },
      });
    } catch (error) {
      throw nameTrustedRouter(error);
    }
  },
};

export default trustedRouterAgent;
