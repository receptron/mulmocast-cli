import type { AgentFunctionInfo } from "graphai";
import { TRUSTEDROUTER_BASE_URL } from "../types/provider2agent.js";
import { runRouterTtsAgent, type RouterTtsAgentFunction, type RouterTtsSpec } from "./tts_openrouter_agent.js";

// TrustedRouter rejects body fields it does not know, and its speech API has no instructions field.
const trustedRouterTtsSpec: RouterTtsSpec = {
  provider: "trustedrouter",
  label: "TrustedRouter",
  agentName: "ttsTrustedrouterAgent",
  keyName: "TRUSTEDROUTER_API_KEY",
  baseURL: TRUSTEDROUTER_BASE_URL,
  supportsInstructions: false,
  extraHeaders: { "X-Title": "MulmoCast" },
};

export const ttsTrustedrouterAgent: RouterTtsAgentFunction = async (context) => runRouterTtsAgent(trustedRouterTtsSpec, context);

const ttsTrustedrouterAgentInfo: AgentFunctionInfo = {
  name: "ttsTrustedrouterAgent",
  agent: ttsTrustedrouterAgent,
  mock: ttsTrustedrouterAgent,
  samples: [],
  description: "TrustedRouter TTS agent",
  category: ["tts"],
  author: "Receptron Team",
  repository: "https://github.com/receptron/mulmocast-cli/",
  license: "MIT",
  environmentVariables: ["TRUSTEDROUTER_API_KEY"],
};

export default ttsTrustedrouterAgentInfo;
