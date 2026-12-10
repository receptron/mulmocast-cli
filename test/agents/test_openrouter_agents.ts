import test from "node:test";
import assert from "node:assert";
import fs from "fs";
import os from "os";
import path from "path";

import { imageOpenrouterAgent } from "../../src/agents/image_openrouter_agent.js";
import { ttsOpenrouterAgent } from "../../src/agents/tts_openrouter_agent.js";
import { openRouterAgent } from "../../src/agents/llm_openrouter_agent.js";
import { OPENROUTER_BASE_URL, provider2ImageAgent, provider2LLMAgent, provider2TTSAgent } from "../../src/types/provider2agent.js";
import { mulmoScriptSchema } from "../../src/types/schema.js";
import { currentMulmoScriptVersion } from "../../src/types/const.js";
import { llmPair } from "../../src/utils/utils.js";
import { MulmoPresentationStyleMethods } from "../../src/methods/mulmo_presentation_style.js";
import { apiErrorType, apiKeyInvalidType, apiKeyMissingType, apiRateLimitErrorType, invalidResponseType } from "../../src/utils/error_cause.js";

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];

const mockImageContext = (overrides: {
  prompt?: string;
  referenceImages?: string[] | null;
  model?: string;
  quality?: "low" | "medium" | "high" | "auto";
  canvasSize?: { width: number; height: number };
  apiKey?: string;
  baseURL?: string;
}) =>
  ({
    namedInputs: {
      prompt: overrides.prompt ?? "A serene mountain lake",
      referenceImages: overrides.referenceImages ?? null,
    },
    params: {
      model: overrides.model ?? provider2ImageAgent.openrouter.defaultModel,
      canvasSize: overrides.canvasSize ?? { width: 1280, height: 720 },
      moderation: "auto",
      quality: overrides.quality,
    },
    config: {
      apiKey: overrides.apiKey,
      baseURL: overrides.baseURL,
    },
  }) as unknown as Parameters<typeof imageOpenrouterAgent>[0];

const mockTtsContext = (overrides: {
  text?: string;
  model?: string;
  voice?: string;
  instructions?: string;
  speed?: number;
  suppressError?: boolean;
  apiKey?: string;
  baseURL?: string;
}) =>
  ({
    namedInputs: {
      text: overrides.text ?? "Hello from OpenRouter",
    },
    params: {
      model: overrides.model ?? provider2TTSAgent.openrouter.defaultModel,
      voice: overrides.voice ?? provider2TTSAgent.openrouter.defaultVoice,
      suppressError: overrides.suppressError ?? false,
      instructions: overrides.instructions ?? "",
      speed: overrides.speed ?? 0,
    },
    config: {
      apiKey: overrides.apiKey,
      baseURL: overrides.baseURL,
    },
  }) as unknown as Parameters<typeof ttsOpenrouterAgent>[0];

test("openrouter provider mappings, llmPair, and schema validation", () => {
  assert.strictEqual(openRouterAgent.name, "openRouterAgent");
  assert.strictEqual(provider2ImageAgent.openrouter.maxReferenceImages, 10);
  assert.deepStrictEqual(llmPair("openrouter"), {
    agent: "openRouterAgent",
    model: provider2LLMAgent.openrouter.defaultModel,
    max_tokens: provider2LLMAgent.openrouter.max_tokens,
  });

  const parsed = mulmoScriptSchema.parse({
    $mulmocast: { version: currentMulmoScriptVersion },
    speechParams: {
      speakers: {
        Presenter: {
          provider: "openrouter",
          voiceId: "sarah",
          model: "elevenlabs/eleven-multilingual-v2",
        },
      },
    },
    imageParams: {
      provider: "openrouter",
      model: "openai/gpt-image-2.5-sunburst",
    },
    htmlImageParams: {
      provider: "openrouter",
      model: "openai/gpt-4.1",
    },
    beats: [{ text: "Hello" }],
  });

  assert.strictEqual(parsed.speechParams.speakers.Presenter.provider, "openrouter");
  assert.strictEqual(parsed.imageParams?.provider, "openrouter");
  assert.strictEqual(parsed.htmlImageParams?.provider, "openrouter");
  const htmlInfo = MulmoPresentationStyleMethods.getHtmlImageAgentInfo(parsed);
  assert.strictEqual(htmlInfo.agent, "openRouterAgent");
  assert.strictEqual(htmlInfo.model, "openai/gpt-4.1");
});

test("openRouterAgent throws apiKeyMissingError when apiKey is absent", async () => {
  await assert.rejects(
    () =>
      openRouterAgent.agent({
        namedInputs: { prompt: "hi" },
        params: { model: "openai/gpt-4.1" },
        config: {},
        debugInfo: { nodeId: "n", retry: 0, state: "executing", subGraphs: new Map(), verbose: false },
        filterParams: {},
      }),
    (err: Error & { cause?: { type?: string; envVarName?: string } }) =>
      err.cause?.type === apiKeyMissingType && err.cause?.envVarName === "OPENROUTER_API_KEY",
  );
});

test("imageOpenrouterAgent throws apiKeyMissingError when apiKey is absent", async () => {
  await assert.rejects(
    () => imageOpenrouterAgent(mockImageContext({})),
    (err: Error & { cause?: { type?: string; envVarName?: string } }) =>
      err.cause?.type === apiKeyMissingType && err.cause?.envVarName === "OPENROUTER_API_KEY",
  );
});

test("imageOpenrouterAgent posts /images with aspect_ratio, input_references, and returns decoded buffer", async () => {
  const originalFetch = globalThis.fetch;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mulmo-or-img-"));
  const refPath = path.join(tmpDir, "ref.png");
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  fs.writeFileSync(refPath, pngHeader);

  let capturedUrl = "";
  let capturedHeaders: Record<string, string> = {};
  let capturedBody: Record<string, unknown> = {};
  const pngBytes = Buffer.from("generated-png-bytes");

  globalThis.fetch = (async (input: FetchInput, init?: FetchInit) => {
    capturedUrl = String(input);
    capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
    capturedBody = JSON.parse(String(init?.body ?? "{}"));
    return new Response(
      JSON.stringify({
        data: [{ b64_json: pngBytes.toString("base64") }],
        usage: { prompt_tokens: 10, completion_tokens: 200, total_tokens: 210 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const result = await imageOpenrouterAgent(
      mockImageContext({
        apiKey: "or-test-key",
        referenceImages: [refPath],
        quality: "high",
      }),
    );

    assert.strictEqual(capturedUrl, `${OPENROUTER_BASE_URL}/images`);
    assert.strictEqual(capturedHeaders.Authorization, "Bearer or-test-key");
    assert.strictEqual(capturedBody.model, "openai/gpt-image-2.5-sunburst");
    assert.strictEqual(capturedBody.aspect_ratio, "16:9");
    assert.strictEqual(capturedBody.response_format, "b64_json");
    assert.strictEqual(capturedBody.quality, "high");
    assert.deepStrictEqual(capturedBody.input_references, [
      {
        type: "image_url",
        image_url: { url: `data:image/png;base64,${pngHeader.toString("base64")}` },
      },
    ]);
    assert.deepStrictEqual(result?.buffer, pngBytes);
    assert.deepStrictEqual(result?.usage, {
      provider: "openrouter",
      model: "openai/gpt-image-2.5-sunburst",
      inputTokens: 10,
      outputTokens: 200,
      totalTokens: 210,
    });
  } finally {
    globalThis.fetch = originalFetch;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("imageOpenrouterAgent downloads URL output and maps 401/429 errors", async () => {
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];

  globalThis.fetch = (async (input: FetchInput) => {
    const url = String(input);
    calls.push(url);
    if (url === `${OPENROUTER_BASE_URL}/images`) {
      return new Response(JSON.stringify({ data: [{ url: "https://cdn.example.test/image.png" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(Buffer.from("downloaded-bytes"), { status: 200 });
  }) as typeof fetch;

  try {
    const res = await imageOpenrouterAgent(mockImageContext({ apiKey: "or-key" }));
    assert.deepStrictEqual(calls, [`${OPENROUTER_BASE_URL}/images`, "https://cdn.example.test/image.png"]);
    assert.deepStrictEqual(res?.buffer, Buffer.from("downloaded-bytes"));

    globalThis.fetch = (async () => new Response(JSON.stringify({ error: { message: "bad key" } }), { status: 401 })) as unknown as typeof fetch;
    await assert.rejects(
      () => imageOpenrouterAgent(mockImageContext({ apiKey: "bad" })),
      (err: Error & { cause?: { type?: string } }) => err.cause?.type === apiKeyInvalidType,
    );

    globalThis.fetch = (async () => new Response(JSON.stringify({ error: { message: "rate limited" } }), { status: 429 })) as unknown as typeof fetch;
    await assert.rejects(
      () => imageOpenrouterAgent(mockImageContext({ apiKey: "limit" })),
      (err: Error & { cause?: { type?: string } }) => err.cause?.type === apiRateLimitErrorType,
    );

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ unexpected: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof fetch;
    await assert.rejects(
      () => imageOpenrouterAgent(mockImageContext({ apiKey: "ok" })),
      (err: Error & { cause?: { type?: string } }) => err.cause?.type === invalidResponseType,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("imageOpenrouterAgent wraps missing reference file errors", async () => {
  await assert.rejects(
    () => imageOpenrouterAgent(mockImageContext({ apiKey: "ok", referenceImages: ["/nonexistent/openrouter-ref.png"] })),
    (err: Error & { cause?: { type?: string } }) => err.cause?.type === apiErrorType,
  );
});

test("imageOpenrouterAgent rejects unsupported reference extensions and wraps native network errors", async () => {
  const originalFetch = globalThis.fetch;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mulmo-or-bmp-"));
  const bmpPath = path.join(tmpDir, "ref.bmp");
  fs.writeFileSync(bmpPath, Buffer.from("bmp"));

  try {
    await assert.rejects(
      () => imageOpenrouterAgent(mockImageContext({ apiKey: "ok", referenceImages: [bmpPath] })),
      (err: Error & { cause?: { type?: string } }) =>
        err.cause?.type === apiErrorType && err.message.includes("Unsupported or unrecognized reference image format"),
    );

    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed", { cause: Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" }) });
    }) as unknown as typeof fetch;
    await assert.rejects(
      () => imageOpenrouterAgent(mockImageContext({ apiKey: "ok" })),
      (err: Error & { cause?: { type?: string } }) => err.cause?.type === apiErrorType && err.message.includes("ENOTFOUND"),
    );
  } finally {
    globalThis.fetch = originalFetch;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("imageOpenrouterAgent enforces reference limits and detects bytes from .png cache files", async () => {
  const originalFetch = globalThis.fetch;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mulmo-or-refs-"));
  const paths: string[] = [];
  const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

  for (let i = 0; i < 11; i++) {
    const p = path.join(tmpDir, `ref${i}.png`);
    fs.writeFileSync(p, jpegHeader);
    paths.push(p);
  }
  const webpHeader = Buffer.from([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
  fs.writeFileSync(paths[0], webpHeader);

  let capturedBody: Record<string, unknown> = {};
  globalThis.fetch = (async (_input: FetchInput, init?: FetchInit) => {
    capturedBody = JSON.parse(String(init?.body ?? "{}"));
    return new Response(JSON.stringify({ data: [{ b64_json: pngHeader.toString("base64") }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    await imageOpenrouterAgent(
      mockImageContext({
        apiKey: "or-key",
        model: "black-forest-labs/flux-3-1-image",
        referenceImages: paths,
      }),
    );

    const refs = capturedBody.input_references as Array<{ image_url: { url: string } }>;
    assert.strictEqual(refs.length, 10, "flux-3-1-image should cap references at 10");
    assert(refs[0].image_url.url.startsWith("data:image/webp;base64,"), "should detect webp from .png cache file");
    assert(refs[1].image_url.url.startsWith("data:image/jpeg;base64,"), "should detect jpeg from .png cache file");
  } finally {
    globalThis.fetch = originalFetch;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("ttsOpenrouterAgent throws apiKeyMissingError when apiKey is absent", async () => {
  await assert.rejects(
    () => ttsOpenrouterAgent(mockTtsContext({})),
    (err: Error & { cause?: { type?: string; envVarName?: string } }) =>
      err.cause?.type === apiKeyMissingType && err.cause?.envVarName === "OPENROUTER_API_KEY",
  );
});

test("ttsOpenrouterAgent sends /audio/speech with response_format mp3 and returns audio buffer and usage", async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = "";
  let capturedBody: Record<string, unknown> = {};
  const mp3Bytes = Buffer.from("mp3-audio-bytes");

  globalThis.fetch = (async (input: FetchInput, init?: FetchInit) => {
    capturedUrl = String(input);
    capturedBody = JSON.parse(String(init?.body ?? "{}"));
    return new Response(mp3Bytes, {
      status: 200,
      headers: { "Content-Type": "audio/mpeg" },
    });
  }) as typeof fetch;

  try {
    const result = await ttsOpenrouterAgent(
      mockTtsContext({
        apiKey: "or-tts-key",
        text: "Testing speech",
        instructions: "warm",
        speed: 1.1,
      }),
    );
    assert.strictEqual(capturedUrl, `${OPENROUTER_BASE_URL}/audio/speech`);
    assert.strictEqual(capturedBody.model, "elevenlabs/eleven-multilingual-v2");
    assert.strictEqual(capturedBody.voice, "sarah");
    assert.strictEqual(capturedBody.input, "Testing speech");
    assert.strictEqual(capturedBody.response_format, "mp3");
    assert.strictEqual(capturedBody.instructions, "warm");
    assert.ok(Math.abs(Number(capturedBody.speed) - 1.1) < 1e-9);
    assert.deepStrictEqual((result as { buffer: Buffer }).buffer, mp3Bytes);
    assert.deepStrictEqual((result as { usage: unknown }).usage, {
      provider: "openrouter",
      model: "elevenlabs/eleven-multilingual-v2",
      inputChars: 14,
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("imageOpenrouterAgent keeps OpenRouter's usage.cost as costUSD", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        data: [{ b64_json: Buffer.from("png").toString("base64") }],
        usage: { prompt_tokens: 10, completion_tokens: 200, total_tokens: 210, cost: 0.0123 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as typeof fetch;
  try {
    const result = await imageOpenrouterAgent(mockImageContext({ apiKey: "or-test-key" }));
    assert.ok(Math.abs((result?.usage?.costUSD ?? 0) - 0.0123) < 1e-12);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
