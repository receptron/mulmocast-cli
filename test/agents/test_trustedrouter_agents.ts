import test from "node:test";
import assert from "node:assert";
import fs from "fs";
import os from "os";
import path from "path";

import { imageTrustedrouterAgent } from "../../src/agents/image_trustedrouter_agent.js";
import { ttsTrustedrouterAgent } from "../../src/agents/tts_trustedrouter_agent.js";
import { trustedRouterAgent, trustedRouterHtmlImageAgent } from "../../src/agents/llm_trustedrouter_agent.js";
import { TRUSTEDROUTER_BASE_URL, provider2ImageAgent, provider2LLMAgent, provider2TTSAgent } from "../../src/types/provider2agent.js";
import { mulmoScriptSchema } from "../../src/types/schema.js";
import { currentMulmoScriptVersion } from "../../src/types/const.js";
import { llmPair } from "../../src/utils/utils.js";
import { MulmoPresentationStyleMethods } from "../../src/methods/mulmo_presentation_style.js";
import { apiErrorType, apiKeyInvalidType, apiKeyMissingType } from "../../src/utils/error_cause.js";

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];
type Captured = { url: string; headers: Headers; body: Record<string, unknown> };

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

const imageContext = (config: { apiKey?: string }, params: Record<string, unknown> = {}, referenceImages: string[] | null = null) =>
  ({
    namedInputs: { prompt: "A serene mountain lake", referenceImages },
    params: { canvasSize: { width: 1280, height: 720 }, moderation: "auto", ...params },
    config,
  }) as unknown as Parameters<typeof imageTrustedrouterAgent>[0];

const ttsContext = (config: { apiKey?: string }, params: Record<string, unknown> = {}) =>
  ({
    namedInputs: { text: "Testing speech" },
    params: { suppressError: false, instructions: "", ...params },
    config,
  }) as unknown as Parameters<typeof ttsTrustedrouterAgent>[0];

const llmContext = (config: { apiKey?: string }) => ({
  namedInputs: { prompt: "hi" },
  params: { model: "openai/gpt-5.6-sol" },
  config,
  debugInfo: { nodeId: "n", retry: 0, state: "executing", subGraphs: new Map(), verbose: false },
  filterParams: {},
});

// Answers every request with `respond` and returns what was sent.
const withFetch = async (respond: () => Response, run: () => Promise<void>): Promise<Captured[]> => {
  const originalFetch = globalThis.fetch;
  const captured: Captured[] = [];
  globalThis.fetch = (async (input: FetchInput, init?: FetchInit) => {
    captured.push({ url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body ?? "{}")) });
    return respond();
  }) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
  return captured;
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const isKeyMissing = (err: Error & { cause?: { type?: string; envVarName?: string } }) =>
  err.cause?.type === apiKeyMissingType && err.cause?.envVarName === "TRUSTEDROUTER_API_KEY";

test("trustedrouter provider mappings, llmPair, and schema validation", () => {
  assert.deepStrictEqual(llmPair("trustedrouter"), {
    agent: "trustedRouterAgent",
    model: provider2LLMAgent.trustedrouter.defaultModel,
    max_tokens: provider2LLMAgent.trustedrouter.max_tokens,
  });
  const parsed = mulmoScriptSchema.parse({
    $mulmocast: { version: currentMulmoScriptVersion },
    speechParams: { speakers: { Presenter: { provider: "trustedrouter", voiceId: provider2TTSAgent.trustedrouter.defaultVoice } } },
    imageParams: { provider: "trustedrouter" },
    htmlImageParams: { provider: "trustedrouter" },
    beats: [{ text: "Hello" }],
  });
  assert.strictEqual(parsed.speechParams.speakers.Presenter.provider, "trustedrouter");
  assert.strictEqual(MulmoPresentationStyleMethods.getImageAgentInfo(parsed).agent, "imageTrustedrouterAgent");
  assert.strictEqual(MulmoPresentationStyleMethods.getHtmlImageAgentInfo(parsed).agent, "trustedRouterAgent");
});

test("trustedrouter agents require TRUSTEDROUTER_API_KEY", async () => {
  await assert.rejects(() => trustedRouterAgent.agent(llmContext({})), isKeyMissing);
  await assert.rejects(() => imageTrustedrouterAgent(imageContext({})), isKeyMissing);
  await assert.rejects(() => ttsTrustedrouterAgent(ttsContext({})), isKeyMissing);
});

test("trustedRouterAgent sends chat completions to TrustedRouter by default", async () => {
  const reply = { choices: [{ message: { role: "assistant", content: "hello" } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } };
  const [request] = await withFetch(
    () => json(reply),
    async () => {
      await trustedRouterAgent.agent(llmContext({ apiKey: "tr-key" }));
    },
  );
  assert.strictEqual(request.url, `${TRUSTEDROUTER_BASE_URL}/chat/completions`);
  assert.strictEqual(request.headers.get("authorization"), "Bearer tr-key");
  assert.strictEqual(request.body.model, "openai/gpt-5.6-sol");
});

test("trustedRouterAgent names TrustedRouter when the key is rejected", async () => {
  await withFetch(
    () => json({ error: { message: "bad key" } }, 401),
    async () => {
      await assert.rejects(
        () => trustedRouterAgent.agent(llmContext({ apiKey: "bad" })),
        (err: Error & { cause?: { type?: string; action?: string; agentName?: string } }) =>
          err.cause?.type === apiKeyInvalidType &&
          err.cause?.action === "scripting" &&
          err.cause?.agentName === "trustedRouterAgent" &&
          err.message.includes("TrustedRouter"),
      );
      await assert.rejects(
        () => trustedRouterHtmlImageAgent.agent(llmContext({ apiKey: "bad" })),
        (err: Error & { cause?: { type?: string; action?: string; target?: string } }) =>
          err.cause?.type === apiKeyInvalidType && err.cause?.action === "images" && err.cause?.target === "imageFile" && err.message.includes("TrustedRouter"),
      );
    },
  );
});

test("imageTrustedrouterAgent sends only fields TrustedRouter accepts and returns the decoded image", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mulmo-tr-img-"));
  const refPath = path.join(tmpDir, "ref.png");
  fs.writeFileSync(refPath, PNG_HEADER);
  const image = Buffer.from("generated-png-bytes");
  const usage = { prompt_tokens: 10, completion_tokens: 200, total_tokens: 210, cost: 0.07 };

  try {
    const [request] = await withFetch(
      () => json({ data: [{ b64_json: image.toString("base64"), media_type: "image/png" }], usage }),
      async () => {
        const result = await imageTrustedrouterAgent(imageContext({ apiKey: "tr-key" }, {}, [refPath]));
        assert.deepStrictEqual(result?.buffer, image);
        assert.deepStrictEqual(result?.usage, {
          provider: "trustedrouter",
          model: provider2ImageAgent.trustedrouter.defaultModel,
          inputTokens: 10,
          outputTokens: 200,
          totalTokens: 210,
          costUSD: 0.07,
        });
      },
    );
    assert.strictEqual(request.url, `${TRUSTEDROUTER_BASE_URL}/images`);
    assert.strictEqual(request.headers.get("authorization"), "Bearer tr-key");
    assert.strictEqual(request.headers.get("x-title"), "MulmoCast");
    assert.deepStrictEqual(request.body, {
      model: "google/gemini-3.1-flash-image",
      prompt: "A serene mountain lake",
      aspect_ratio: "16:9",
      input_references: [{ type: "image_url", image_url: { url: `data:image/png;base64,${PNG_HEADER.toString("base64")}` } }],
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("imageTrustedrouterAgent picks a ratio every listed model accepts and names TrustedRouter in errors", async () => {
  const [request] = await withFetch(
    () => json({ error: { message: "input_references must be between 0 and 0" } }, 400),
    async () => {
      await assert.rejects(
        () => imageTrustedrouterAgent(imageContext({ apiKey: "tr-key" }, { canvasSize: { width: 1080, height: 1350 } })),
        (err: Error & { cause?: { type?: string; agentName?: string } }) =>
          err.cause?.type === apiErrorType &&
          err.cause?.agentName === "imageTrustedrouterAgent" &&
          err.message === "Failed to generate image with TrustedRouter (HTTP 400): input_references must be between 0 and 0",
      );
    },
  );
  assert.strictEqual(request.body.aspect_ratio, "3:4"); // 4:5 is not accepted by every model
});

test("ttsTrustedrouterAgent requests mp3 with a voice id and leaves instructions out", async () => {
  const mp3 = Buffer.from("mp3-audio-bytes");
  const [request] = await withFetch(
    () => new Response(mp3, { status: 200, headers: { "Content-Type": "audio/mpeg" } }),
    async () => {
      const result = await ttsTrustedrouterAgent(ttsContext({ apiKey: "tr-key" }, { instructions: "warm" }));
      assert.deepStrictEqual(result, {
        buffer: mp3,
        usage: { provider: "trustedrouter", model: "elevenlabs/eleven-multilingual-v2", inputChars: 14 },
      });
    },
  );
  assert.strictEqual(request.url, `${TRUSTEDROUTER_BASE_URL}/audio/speech`);
  assert.strictEqual(request.headers.get("authorization"), "Bearer tr-key");
  assert.strictEqual(request.headers.get("x-title"), "MulmoCast");
  assert.deepStrictEqual(request.body, {
    model: "elevenlabs/eleven-multilingual-v2",
    voice: "EXAVITQu4vr4xnSDxMaL",
    input: "Testing speech",
    response_format: "mp3",
  });
});

test("ttsTrustedrouterAgent names TrustedRouter when the key is rejected", async () => {
  await withFetch(
    () => json({ error: { message: "bad key" } }, 401),
    async () => {
      await assert.rejects(
        () => ttsTrustedrouterAgent(ttsContext({ apiKey: "bad" })),
        (err: Error & { cause?: { type?: string } }) => err.cause?.type === apiKeyInvalidType && err.message.includes("TrustedRouter"),
      );
    },
  );
});
