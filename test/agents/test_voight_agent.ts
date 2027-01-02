import test from "node:test";
import assert from "node:assert";

import { voightAgent } from "../../src/agents/llm_voight_agent.js";
import { VOIGHT_BASE_URL, provider2LLMAgent } from "../../src/types/provider2agent.js";
import { mulmoScriptSchema } from "../../src/types/schema.js";
import { currentMulmoScriptVersion } from "../../src/types/const.js";
import { llmPair, settings2GraphAIConfig } from "../../src/utils/utils.js";
import { apiKeyMissingType } from "../../src/utils/error_cause.js";

test("voight provider mapping and llmPair", () => {
  assert.strictEqual(voightAgent.name, provider2LLMAgent.voight.agentName);
  assert.ok(provider2LLMAgent.voight.models.includes(provider2LLMAgent.voight.defaultModel));
  assert.deepStrictEqual(llmPair("voight"), { agent: "voightAgent", model: "qwen/qwen4-35b-a3b", max_tokens: 16384 });
  assert.deepStrictEqual(llmPair("voight", "z-ai/glm-5.4"), { agent: "voightAgent", model: "z-ai/glm-5.4", max_tokens: 16384 });
});

test("voight is accepted for HTML slides", () => {
  const parsed = mulmoScriptSchema.parse({
    $mulmocast: { version: currentMulmoScriptVersion },
    htmlImageParams: { provider: "voight", model: "qwen/qwen4-35b-a3b" },
    beats: [{ text: "Hello" }],
  });
  assert.strictEqual(parsed.htmlImageParams?.provider, "voight");
});

test("voight config: default base URL, overrides, no leak into other agents", () => {
  assert.deepStrictEqual(settings2GraphAIConfig({}, { VOIGHT_API_KEY: "voight_env" }), {
    voightAgent: { apiKey: "voight_env", baseURL: VOIGHT_BASE_URL },
  });
  assert.deepStrictEqual(
    settings2GraphAIConfig({ LLM_VOIGHT_API_KEY: "llm_setting", VOIGHT_BASE_URL: "https://voight.test/v1" }, { VOIGHT_API_KEY: "voight_env" }),
    {
      voightAgent: { apiKey: "llm_setting", baseURL: "https://voight.test/v1" },
    },
  );
});

test("voight agent without a key reports the missing variable", async () => {
  const context = { params: {}, namedInputs: { prompt: "hi" }, config: {} } as unknown as Parameters<typeof voightAgent.agent>[0];
  await assert.rejects(voightAgent.agent(context), (error: Error) => {
    const cause = error.cause as { type?: string; envVarName?: string };
    assert.strictEqual(cause.type, apiKeyMissingType);
    return error.message.includes("VOIGHT_API_KEY");
  });
});
