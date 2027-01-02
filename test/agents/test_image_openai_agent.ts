import test, { mock } from "node:test";
import assert from "node:assert";
import { imageOpenaiAgent, buildDeprecatedModelMessage } from "../../src/agents/image_openai_agent.js";
import {
  gptImageQuality,
  gptImages,
  isGptImage25Model,
  isGptImageModel,
  provider2ImageAgent,
  retiredGptImageModelHints,
} from "../../src/types/provider2agent.js";
import OpenAI from "openai";
import type { OpenAIImageQuality } from "../../src/types/agent.js";
import { agentCallContext } from "../fixtures.js";

const OPENAI_BASE_URL = "https://api.openai.com/v1";
const AZURE_BASE_URL = "https://example.openai.azure.com/";
const GATEWAY_BASE_URL = "https://gateway.example.com/v1";

// The SDK reads this variable, so a developer's shell must not decide which endpoint these tests use.
delete process.env.OPENAI_BASE_URL;

const baseParams = { ...agentCallContext, config: { apiKey: "fake-key-not-used" } };

const canvasSize = { width: 1024, height: 1024 };

test("buildDeprecatedModelMessage returns migration hint for dall-e-2", () => {
  const message = buildDeprecatedModelMessage("dall-e-2", OPENAI_BASE_URL);
  assert.ok(message);
  assert.match(message, /dall-e-2.*no longer available/);
  assert.match(message, /gpt-image-2\.5-sunburst/);
});

test("buildDeprecatedModelMessage returns migration hint for dall-e-3", () => {
  const message = buildDeprecatedModelMessage("dall-e-3", OPENAI_BASE_URL);
  assert.ok(message);
  assert.match(message, /dall-e-3.*no longer available/);
  assert.match(message, /gpt-image-2\.5-sunburst/);
});

const RETIRED_GPT_IMAGES = Object.keys(retiredGptImageModelHints);

test("buildDeprecatedModelMessage returns null for models OpenAI still serves", () => {
  [...gptImages, "gpt-image-2"].forEach((model) => assert.strictEqual(buildDeprecatedModelMessage(model, OPENAI_BASE_URL), null, model));
});

test("buildDeprecatedModelMessage: GPT Image models OpenAI has shut down, except on a custom endpoint", () => {
  assert.deepStrictEqual(RETIRED_GPT_IMAGES, ["gpt-image-1", "gpt-image-1-mini", "gpt-image-1.5", "gpt-image-1.5-2025-12-16"]);
  RETIRED_GPT_IMAGES.forEach((model) => {
    assert.strictEqual(
      buildDeprecatedModelMessage(model, OPENAI_BASE_URL),
      `OpenAI image model "${model}" is no longer available. Use 'gpt-image-2.5-sunburst' or another supported model.`,
    );
    assert.ok(buildDeprecatedModelMessage(model, "https://eu.api.openai.com/v1"), model);
    [AZURE_BASE_URL, GATEWAY_BASE_URL, "https://api.openai.com.example.com/v1", "not a url"].forEach((baseURL) =>
      assert.strictEqual(buildDeprecatedModelMessage(model, baseURL), null, `${model} ${baseURL}`),
    );
  });
  assert.ok(buildDeprecatedModelMessage("dall-e-3", AZURE_BASE_URL));
});

test("buildDeprecatedModelMessage returns null for unknown / future model names", () => {
  assert.strictEqual(buildDeprecatedModelMessage("gpt-image-99", OPENAI_BASE_URL), null);
  assert.strictEqual(buildDeprecatedModelMessage("typo-model", OPENAI_BASE_URL), null);
  assert.strictEqual(buildDeprecatedModelMessage("", OPENAI_BASE_URL), null);
});

test("imageOpenaiAgent rejects deprecated dall-e-2 before calling the API", async () => {
  await assert.rejects(
    () =>
      imageOpenaiAgent({
        ...baseParams,
        namedInputs: { prompt: "test prompt", referenceImages: [] },
        params: { model: "dall-e-2", canvasSize, moderation: "auto" },
      }),
    (err: Error) => /dall-e-2.*no longer available/.test(err.message) && /gpt-image-2\.5-sunburst/.test(err.message),
    "expected upfront deprecation rejection without an API call",
  );
});

test("imageOpenaiAgent rejects deprecated dall-e-3 before calling the API", async () => {
  await assert.rejects(
    () =>
      imageOpenaiAgent({
        ...baseParams,
        namedInputs: { prompt: "test prompt", referenceImages: [] },
        params: { model: "dall-e-3", canvasSize, moderation: "auto" },
      }),
    (err: Error) => /dall-e-3.*no longer available/.test(err.message) && /gpt-image-2\.5-sunburst/.test(err.message),
    "expected upfront deprecation rejection without an API call",
  );
});

test("offered models: no model OpenAI has shut down or is about to, for OpenAI and OpenRouter", () => {
  assert.deepStrictEqual(provider2ImageAgent.openai.models, ["gpt-image-2.5-sunburst", "gpt-image-2.5-flare"]);
  [...RETIRED_GPT_IMAGES, "gpt-image-2"].forEach((model) =>
    assert.strictEqual(provider2ImageAgent.openrouter.models.includes(`openai/${model}`), false, model),
  );
  [provider2ImageAgent.openai, provider2ImageAgent.openrouter].forEach(({ defaultModel, models }) => assert.ok(models.includes(defaultModel), defaultModel));
});

test("isGptImageModel: every GPT Image model, offered or not", () => {
  [...gptImages, ...RETIRED_GPT_IMAGES, "gpt-image-2"].forEach((model) => assert.strictEqual(isGptImageModel(model), true, model));
  ["dall-e-3", "gemini-3-pro-image", "my-gpt-image-2", "gpt-image", ""].forEach((model) => assert.strictEqual(isGptImageModel(model), false, model));
});

test("gptImageQuality: the 2.5 models default to high; a set quality and the older models are left alone", () => {
  assert.strictEqual(gptImageQuality("gpt-image-2.5-sunburst"), "high");
  assert.strictEqual(gptImageQuality("gpt-image-2.5-flare", undefined), "high");
  assert.strictEqual(gptImageQuality(provider2ImageAgent.openai.defaultModel), "high");
  assert.strictEqual(gptImageQuality("gpt-image-2.5-sunburst", "low"), "low");
  assert.strictEqual(gptImageQuality("gpt-image-2.5-sunburst", "auto"), "auto");
  ["gpt-image-1", "gpt-image-1-mini", "gpt-image-1.5", "gpt-image-2"].forEach((model) => assert.strictEqual(gptImageQuality(model), undefined, model));
  assert.strictEqual(gptImageQuality("gpt-image-1", "medium"), "medium");
});

test("isGptImage25Model: the 2.5 models only", () => {
  ["gpt-image-2.5-sunburst", "gpt-image-2.5-flare"].forEach((model) => assert.strictEqual(isGptImage25Model(model), true, model));
  ["gpt-image-2", "gpt-image-1.5", "gpt-image-1", "gpt-image-1-mini", ""].forEach((model) => assert.strictEqual(isGptImage25Model(model), false, model));
});

type CanvasSize = { width: number; height: number };
type SentImageParams = { model: string; quality?: OpenAIImageQuality; canvasSize?: CanvasSize };

const sentImageRequests = async (params: SentImageParams, baseURL?: string) => {
  const sent: OpenAI.ImageGenerateParams[] = [];
  const generate = mock.method(OpenAI.Images.prototype, "generate", async (body: OpenAI.ImageGenerateParams) => {
    sent.push(body);
    throw new Error("request captured");
  });
  try {
    await assert.rejects(
      () =>
        imageOpenaiAgent({
          ...baseParams,
          config: { ...baseParams.config, baseURL },
          namedInputs: { prompt: "a cat", referenceImages: [] },
          params: { canvasSize, moderation: "auto", ...params },
        }),
      /request captured/,
    );
  } finally {
    generate.mock.restore();
  }
  return sent;
};

const sentImageQuality = async (params: SentImageParams) => (await sentImageRequests(params)).map(({ quality }) => quality);

test("imageOpenaiAgent rejects a GPT Image model OpenAI has shut down without sending a request", async () => {
  const generate = mock.method(OpenAI.Images.prototype, "generate", async () => assert.fail("a request was sent"));
  try {
    await Promise.all(
      RETIRED_GPT_IMAGES.map((model) =>
        assert.rejects(
          () => imageOpenaiAgent({ ...baseParams, namedInputs: { prompt: "a cat", referenceImages: [] }, params: { model, canvasSize, moderation: "auto" } }),
          /no longer available/,
          model,
        ),
      ),
    );
    assert.strictEqual(generate.mock.callCount(), 0);
  } finally {
    generate.mock.restore();
  }
});

test("imageOpenaiAgent sends a model that is no longer offered to Azure with GPT Image options", async () => {
  const landscape = { width: 1280, height: 720 };
  const [request] = await sentImageRequests({ model: "gpt-image-1.5", canvasSize: landscape }, AZURE_BASE_URL);
  assert.deepStrictEqual(request, { model: "gpt-image-1.5", prompt: "a cat", n: 1, size: "1536x1024", moderation: "auto", background: "opaque" });
});

test("imageOpenaiAgent: a gateway set only through the SDK's OPENAI_BASE_URL is a custom endpoint", async () => {
  process.env.OPENAI_BASE_URL = GATEWAY_BASE_URL;
  try {
    const requests = await sentImageRequests({ model: "gpt-image-1.5" });
    assert.deepStrictEqual(
      requests.map(({ model }) => model),
      ["gpt-image-1.5"],
    );
  } finally {
    delete process.env.OPENAI_BASE_URL;
  }
});

test("imageOpenaiAgent rejects a shut-down model when OpenAI's own URL is configured", async () => {
  await assert.rejects(
    () =>
      imageOpenaiAgent({
        ...baseParams,
        config: { ...baseParams.config, baseURL: OPENAI_BASE_URL },
        namedInputs: { prompt: "a cat", referenceImages: [] },
        params: { model: "gpt-image-1.5", canvasSize, moderation: "auto" },
      }),
    /no longer available/,
  );
});

test("imageOpenaiAgent sends the resolved quality to the OpenAI request", async () => {
  assert.deepStrictEqual(await sentImageQuality({ model: "gpt-image-2.5-sunburst" }), ["high"]);
  assert.deepStrictEqual(await sentImageQuality({ model: "gpt-image-2.5-flare", quality: "auto" }), ["auto"]);
  assert.deepStrictEqual(await sentImageQuality({ model: "gpt-image-2.5-sunburst", quality: "low" }), ["low"]);
  assert.deepStrictEqual(await sentImageQuality({ model: "gpt-image-2" }), [undefined]);
});
