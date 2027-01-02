import test from "node:test";
import assert from "node:assert";

import { atlaraAgent } from "../../src/agents/llm_atlara_agent.js";
import { ATLARA_BASE_URL, provider2LLMAgent } from "../../src/types/provider2agent.js";
import { mulmoScriptSchema } from "../../src/types/schema.js";
import { currentMulmoScriptVersion } from "../../src/types/const.js";
import { llmPair } from "../../src/utils/utils.js";
import { MulmoPresentationStyleMethods } from "../../src/methods/mulmo_presentation_style.js";
import { apiKeyMissingType } from "../../src/utils/error_cause.js";

test("atlara provider mapping, llmPair, and htmlImageParams schema", () => {
  assert.strictEqual(atlaraAgent.name, "atlaraAgent");
  assert.strictEqual(provider2LLMAgent.atlara.defaultBaseURL, ATLARA_BASE_URL);
  assert.deepStrictEqual(llmPair("atlara"), {
    agent: "atlaraAgent",
    model: provider2LLMAgent.atlara.defaultModel,
    max_tokens: provider2LLMAgent.atlara.max_tokens,
  });
  assert.deepStrictEqual(llmPair("atlara", "GLM-5.3"), {
    agent: "atlaraAgent",
    model: "GLM-5.3",
    max_tokens: provider2LLMAgent.atlara.max_tokens,
  });

  const parsed = mulmoScriptSchema.parse({
    $mulmocast: { version: currentMulmoScriptVersion },
    htmlImageParams: { provider: "atlara", model: "GLM-5.3" },
    beats: [{ text: "Hello" }],
  });
  assert.strictEqual(parsed.htmlImageParams?.provider, "atlara");
  const htmlInfo = MulmoPresentationStyleMethods.getHtmlImageAgentInfo(parsed);
  assert.strictEqual(htmlInfo.agent, "atlaraAgent");
  assert.strictEqual(htmlInfo.model, "GLM-5.3");
});

test("atlaraAgent throws apiKeyMissingError when apiKey is absent", async () => {
  await assert.rejects(
    () =>
      atlaraAgent.agent({
        namedInputs: { prompt: "hi" },
        params: { model: "DeepSeek-V4.1-Flash" },
        config: {},
        debugInfo: { nodeId: "n", retry: 0, state: "executing", subGraphs: new Map(), verbose: false },
        filterParams: {},
      }),
    (err: Error & { cause?: { type?: string; envVarName?: string } }) => err.cause?.type === apiKeyMissingType && err.cause?.envVarName === "ATLARA_API_KEY",
  );
});
