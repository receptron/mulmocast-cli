import test from "node:test";
import assert from "node:assert";
import { GraphAI, GraphAILogger } from "graphai";
import type { AgentFunctionInfo } from "graphai";
import * as vanilla from "@graphai/vanilla";

import { resolveTranslateModel, TRANSLATE_DEFAULT_MODEL, TRANSLATE_MODEL_KEY } from "../../src/utils/translate_model.js";
import { settings2GraphAIConfig } from "../../src/utils/utils.js";
import { translate_graph_data } from "../../src/actions/translate.js";
import { estimateUsage } from "../../src/utils/estimate_usage.js";
import { mulmoScriptSchema } from "../../src/types/schema.js";
import { currentMulmoScriptVersion } from "../../src/types/const.js";
import { printUsageEstimate } from "../../src/cli/helpers.js";
import { createMockContext } from "../actions/utils.js";

const vanillaAgents = vanilla.default ?? vanilla;

test("resolveTranslateModel reads LLM_OPENAI_MODEL, settings before env", () => {
  assert.strictEqual(TRANSLATE_MODEL_KEY, "LLM_OPENAI_MODEL");
  assert.strictEqual(resolveTranslateModel(undefined, { LLM_OPENAI_MODEL: "gpt-4.1" }), "gpt-4.1");
  assert.strictEqual(resolveTranslateModel({ LLM_OPENAI_MODEL: "my-deployment" }, { LLM_OPENAI_MODEL: "gpt-4.1" }), "my-deployment");
  assert.strictEqual(resolveTranslateModel(undefined, { LLM_OPENAI_MODEL: "  gpt-4.1  " }), "gpt-4.1");
  assert.strictEqual(resolveTranslateModel({ LLM_OPENAI_MODEL: "" }, { LLM_OPENAI_MODEL: "gpt-4.1" }), "gpt-4.1", "a blank setting falls through");
  assert.strictEqual(resolveTranslateModel({ LLM_OPENAI_MODEL: "   " }, { LLM_OPENAI_MODEL: "gpt-4.1" }), "gpt-4.1");
});

test("resolveTranslateModel leaves the model unset when nothing usable is configured", () => {
  assert.strictEqual(resolveTranslateModel(), undefined);
  assert.strictEqual(resolveTranslateModel({}, {}), undefined);
  assert.strictEqual(resolveTranslateModel(undefined, { LLM_OPENAI_MODEL: undefined }), undefined);
  assert.strictEqual(resolveTranslateModel(undefined, { LLM_OPENAI_MODEL: "" }), undefined);
  assert.strictEqual(resolveTranslateModel(undefined, { LLM_OPENAI_MODEL: "   " }), undefined);
  assert.strictEqual(resolveTranslateModel(undefined, { OPENAI_MODEL: "gpt-4.1" }), undefined, "the unprefixed name is not read");
  assert.strictEqual(resolveTranslateModel({ OPENAI_MODEL: "gpt-4.1" }, undefined), undefined);
});

test("settings2GraphAIConfig puts the model on openAIAgent only", () => {
  const config = settings2GraphAIConfig(undefined, { OPENAI_API_KEY: "key", LLM_OPENAI_MODEL: "my-deployment", ANTHROPIC_API_KEY: "a", GEMINI_API_KEY: "g" });
  assert.strictEqual(config.openAIAgent?.model, "my-deployment");
  Object.entries(config)
    .filter(([agentName]) => agentName !== "openAIAgent")
    .forEach(([agentName, agentConfig]) => assert.strictEqual(agentConfig?.model, undefined, agentName));
});

test("settings2GraphAIConfig is unchanged when no translate model is configured", () => {
  const env = { OPENAI_API_KEY: "key", OPENAI_MODEL: "ignored" };
  assert.deepStrictEqual(settings2GraphAIConfig(undefined, env), {
    openAIAgent: { apiKey: "key" },
    ttsOpenaiAgent: { apiKey: "key" },
    imageOpenaiAgent: { apiKey: "key" },
  });
});

const capturedModels: unknown[] = [];
// Merged as openAIAgent merges them, so a node-level params.model would win here too.
const captureModel = async ({ config, params }: { config?: Record<string, unknown>; params: Record<string, unknown> }) => {
  capturedModels.push({ ...config, ...params }.model);
  return { text: "こんにちは" };
};
const agentInfo = (name: string, agent: AgentFunctionInfo["agent"]): AgentFunctionInfo => ({
  name,
  agent,
  mock: agent,
  samples: [],
  description: "test stub",
  category: [],
  author: "test",
  repository: "test",
  license: "MIT",
});

test("the configured model reaches openAIAgent through the real translate graph", async () => {
  const context = createMockContext();
  context.studio.script.lang = "en";
  context.studio.script.beats = [{ text: "Hello" }];
  const agents = { ...vanillaAgents, openAIAgent: agentInfo("openAIAgent", captureModel), fileWriteAgent: agentInfo("fileWriteAgent", async () => ({})) };
  const graph = new GraphAI(translate_graph_data, agents, {
    config: settings2GraphAIConfig(undefined, { OPENAI_API_KEY: "key", LLM_OPENAI_MODEL: "my-deployment" }),
  });
  graph.injectValue("context", context);
  graph.injectValue("targetLangs", ["ja"]);
  graph.injectValue("outDirPath", "unused");
  graph.injectValue("outputMultilingualFilePath", "unused");
  capturedModels.length = 0;
  await graph.run();
  assert.deepStrictEqual(capturedModels, ["my-deployment"]);
});

test("estimateUsage prices translation with the configured model, else the default", () => {
  const script = mulmoScriptSchema.parse({
    $mulmocast: { version: currentMulmoScriptVersion },
    lang: "en",
    speechParams: { speakers: { Presenter: { voiceId: "shimmer" } } },
    beats: [{ text: "Hello world" }],
  });
  const translateModels = (translateModel?: string) =>
    estimateUsage(script, { targetLangs: ["ja"], processes: ["translate"], translateModel }).map((record) => record.model);
  assert.deepStrictEqual(translateModels(), [TRANSLATE_DEFAULT_MODEL]);
  assert.deepStrictEqual(translateModels("gpt-4.1"), ["gpt-4.1"]);
  assert.deepStrictEqual(translateModels(""), [TRANSLATE_DEFAULT_MODEL], "blank is unset, as at runtime");
  assert.deepStrictEqual(translateModels("   "), [TRANSLATE_DEFAULT_MODEL]);
  assert.deepStrictEqual(translateModels(" gpt-4.1 "), ["gpt-4.1"]);
  const costOf = (translateModel?: string) =>
    estimateUsage(script, { targetLangs: ["ja"], processes: ["translate"], translateModel }).map((record) => record.costUSD);
  assert.ok(costOf()[0] !== undefined, "the default model is priced");
  assert.deepStrictEqual(costOf("my-deployment"), [undefined], "a name missing from modelPricing stays unpriced");
});

test("mulmo translate --estimate prices with LLM_OPENAI_MODEL", () => {
  const context = createMockContext();
  context.lang = "ja";
  context.studio.script.lang = "en";
  context.studio.script.beats = [{ text: "Hello world" }];
  const logged: unknown[] = [];
  const previousModel = process.env[TRANSLATE_MODEL_KEY];
  process.env[TRANSLATE_MODEL_KEY] = "my-deployment";
  GraphAILogger.setLogger((__level, ...args) => logged.push(...args));
  try {
    printUsageEstimate(context, "translate", true);
  } finally {
    GraphAILogger.setLogger((__level, ...args) => process.stdout.write(`${args.map(String).join(" ")}\n`));
    if (previousModel === undefined) delete process.env[TRANSLATE_MODEL_KEY];
    else process.env[TRANSLATE_MODEL_KEY] = previousModel;
  }
  const records = JSON.parse(String(logged[0]));
  assert.deepStrictEqual(
    records.map((record: { model: string }) => record.model),
    ["my-deployment"],
  );
});
