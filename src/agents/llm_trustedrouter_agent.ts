import { openAIAgent } from "@graphai/openai_agent";
// The copy @graphai/openai_agent throws from, as in actions/images.ts.
import { AuthenticationError, RateLimitError } from "openai/index.js";
import { TRUSTEDROUTER_BASE_URL } from "../types/provider2agent.js";
import { apiKeyMissingError, agentIncorrectAPIKeyError, agentAPIRateLimitError, imageAction, imageFileTarget } from "../utils/error_cause.js";

// The SDK's own errors would be reported as OpenAI's, so name TrustedRouter, and the step that called it.
const nameTrustedRouter = (error: unknown, action: string, target: string): unknown => {
  if (error instanceof AuthenticationError) {
    return new Error("401 Incorrect API key provided with TrustedRouter", {
      cause: agentIncorrectAPIKeyError("trustedRouterAgent", action, target),
    });
  }
  if (error instanceof RateLimitError) {
    return new Error("You exceeded your current TrustedRouter quota", {
      cause: agentAPIRateLimitError("trustedRouterAgent", action, target),
    });
  }
  return error;
};

const createTrustedRouterAgent = (action: string, target: string): typeof openAIAgent => ({
  ...openAIAgent,
  name: "trustedRouterAgent",
  environmentVariables: ["TRUSTEDROUTER_API_KEY"],
  agent: async (context) => {
    if (!context.config?.apiKey) {
      throw new Error("TrustedRouter API key is required (TRUSTEDROUTER_API_KEY)", {
        cause: apiKeyMissingError("trustedRouterAgent", action, "TRUSTEDROUTER_API_KEY"),
      });
    }
    try {
      return await openAIAgent.agent({
        ...context,
        config: { ...context.config, baseURL: context.config.baseURL || TRUSTEDROUTER_BASE_URL },
      });
    } catch (error) {
      throw nameTrustedRouter(error, action, target);
    }
  },
});

export const trustedRouterAgent = createTrustedRouterAgent("scripting", "script");

// The image step writes HTML images with the same agent.
export const trustedRouterHtmlImageAgent = createTrustedRouterAgent(imageAction, imageFileTarget);

export default trustedRouterAgent;
