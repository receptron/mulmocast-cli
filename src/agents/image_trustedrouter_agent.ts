import type { AgentFunctionInfo } from "graphai";
import { TRUSTEDROUTER_BASE_URL } from "../types/provider2agent.js";
import { runRouterImageAgent, type RouterImageAgentFunction, type RouterImageSpec } from "./image_openrouter_agent.js";

// TrustedRouter always answers with b64_json and rejects body fields it does not know, response_format included.
// The aspect ratios are the ones every model in provider2ImageAgent.trustedrouter accepts.
const trustedRouterImageSpec: RouterImageSpec = {
  provider: "trustedrouter",
  label: "TrustedRouter",
  agentName: "imageTrustedrouterAgent",
  keyName: "TRUSTEDROUTER_API_KEY",
  baseURL: TRUSTEDROUTER_BASE_URL,
  aspectRatios: ["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9"],
  extraHeaders: { "X-Title": "MulmoCast" },
};

export const imageTrustedrouterAgent: RouterImageAgentFunction = async (context) => runRouterImageAgent(trustedRouterImageSpec, context);

const imageTrustedrouterAgentInfo: AgentFunctionInfo = {
  name: "imageTrustedrouterAgent",
  agent: imageTrustedrouterAgent,
  mock: imageTrustedrouterAgent,
  samples: [],
  description: "TrustedRouter Image agent",
  category: ["image"],
  author: "Receptron Team",
  repository: "https://github.com/receptron/mulmocast-cli/",
  license: "MIT",
  environmentVariables: ["TRUSTEDROUTER_API_KEY"],
};

export default imageTrustedrouterAgentInfo;
