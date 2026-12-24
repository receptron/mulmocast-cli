import test, { afterEach } from "node:test";
import assert from "node:assert";
import { readdirSync } from "fs";
import { fileURLToPath } from "url";

import { generateBeatAudio } from "../../src/actions/audio.js";
import { ttsAniwaffleAgent } from "../../src/agents/tts_aniwaffle_agent.js";
import { provider2TTSAgent } from "../../src/types/provider2agent.js";
import { apiErrorType, apiKeyInvalidType, apiKeyMissingType, apiRateLimitErrorType, invalidResponseType } from "../../src/utils/error_cause.js";
import { getFileObject } from "../../src/cli/helpers.js";
import { initializeContextFromFiles } from "../../src/utils/context.js";
import { trackedTmpDirs } from "../tmp_dirs.js";

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];

const tmpDir = trackedTmpDirs("mulmo-aniwaffle-");
const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const ttsContext = (params: Record<string, unknown> = {}, config: Record<string, unknown> = { apiKey: "test-key" }, text = "こんにちは") =>
  ({ namedInputs: { text }, params, config }) as unknown as Parameters<typeof ttsAniwaffleAgent>[0];

const mockFetch = (respond: () => Response) => {
  const calls: { url: string; headers: Headers; redirect?: string; body: unknown }[] = [];
  globalThis.fetch = async (input: FetchInput, init?: FetchInit) => {
    calls.push({ url: String(input), headers: new Headers(init?.headers), redirect: init?.redirect, body: JSON.parse(String(init?.body)) });
    return respond();
  };
  return calls;
};

const mp3Response = (headers: Record<string, string> = {}) =>
  new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "audio/mpeg", ...headers } });

const errorResponse = (status: number, code: string, detail: string | null) => () => Response.json({ code, detail, retryable: false }, { status });

const rejectsWith = (type: string, message: RegExp) => (error: Error & { cause?: { type?: string; agentName?: string } }) => {
  assert.strictEqual(error.cause?.type, type);
  assert.strictEqual(error.cause?.agentName, "ttsAniwaffleAgent");
  assert.match(error.message, message);
  return true;
};

test("ttsAniwaffleAgent requests mp3 with the default model and voice", async () => {
  const calls = mockFetch(() => mp3Response({ "X-Cost-Usd": "0.000307" }));
  const result = await ttsAniwaffleAgent(ttsContext());

  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].url, "https://aniwaffle.com/v1/audio/speech");
  assert.strictEqual(calls[0].redirect, "error");
  assert.strictEqual(calls[0].headers.get("Authorization"), "Bearer test-key");
  assert.strictEqual(calls[0].headers.get("X-Aniwaffle-Client"), "mulmocast/1");
  assert.deepStrictEqual(calls[0].body, {
    model: "waffle:0.1-flash-preview",
    voice: "builtin_voice_068",
    input: "こんにちは",
    response_format: "mp3",
  });
  assert.deepStrictEqual(result, {
    buffer: Buffer.from([1, 2, 3]),
    usage: { provider: "aniwaffle", model: "waffle:0.1-flash-preview", inputChars: 5, costUSD: 0.000307 },
  });
});

test("ttsAniwaffleAgent uses the given model and voice", async () => {
  const calls = mockFetch(() => mp3Response());
  const result = await ttsAniwaffleAgent(ttsContext({ model: "waffle:0.1-preview", voice: "builtin_voice_069" }));

  assert.deepStrictEqual(calls[0].body, { model: "waffle:0.1-preview", voice: "builtin_voice_069", input: "こんにちは", response_format: "mp3" });
  // No X-Cost-Usd header means the cost is unknown, not zero.
  assert.ok(result && "usage" in result && result.usage && !("costUSD" in result.usage));
});

test("ttsAniwaffleAgent refuses a model of another provider before the request", async () => {
  const calls = mockFetch(() => mp3Response());
  await assert.rejects(() => ttsAniwaffleAgent(ttsContext({ model: "tts-1" })), rejectsWith(apiErrorType, /no model "tts-1".*waffle:0\.1-flash-preview\.$/));
  assert.strictEqual(calls.length, 0);
});

test("ttsAniwaffleAgent keeps tags and escapes and escapes other markup", async () => {
  const calls = mockFetch(() => mp3Response());
  const text = "<happy>See [1]</happy> [laughing] <left:near>a < b</left:near> \\[ok\\] C:\\dir <b> [Enter]";
  const result = await ttsAniwaffleAgent(ttsContext({}, undefined, text));

  assert.partialDeepStrictEqual(calls[0].body, {
    input: "<happy>See \\[1]</happy> [laughing] <left:near>a \\< b</left:near> \\[ok\\] C:\\\\dir \\<b> \\[Enter]",
  });
  assert.ok(result && "usage" in result && result.usage?.inputChars === text.length);
});

test("ttsAniwaffleAgent refuses a missing or malformed API key before the request", async () => {
  const calls = mockFetch(() => mp3Response());
  await assert.rejects(() => ttsAniwaffleAgent(ttsContext({}, {})), rejectsWith(apiKeyMissingType, /ANIWAFFLE_API_KEY/));
  for (const apiKey of ["secret\nkey", "secret key", "secret-ключ"]) {
    await assert.rejects(() => ttsAniwaffleAgent(ttsContext({}, { apiKey })), rejectsWith(apiKeyInvalidType, /^(?!.*secret).*ANIWAFFLE_API_KEY/s));
  }
  assert.strictEqual(calls.length, 0);
});

test("ttsAniwaffleAgent maps HTTP errors and shows the reason", async () => {
  const cases: [number, string, string | null, string, RegExp][] = [
    [401, "unauthorized", "Invalid API key or token.", apiKeyInvalidType, /401 unauthorized Invalid API key or token\.$/],
    [429, "rate_limited", "Too many requests at once.", apiRateLimitErrorType, /429 rate_limited Too many requests at once\.$/],
    [400, "invalid_voice", 'voice_id "alloy" does not match.', apiErrorType, /400 invalid_voice voice_id "alloy" does not match\.$/],
    [500, "internal_error", null, apiErrorType, /500 internal_error$/],
  ];
  for (const [status, code, detail, type, message] of cases) {
    const calls = mockFetch(errorResponse(status, code, detail));
    await assert.rejects(() => ttsAniwaffleAgent(ttsContext()), rejectsWith(type, message));
    assert.strictEqual(calls.length, 1);
  }
});

test("ttsAniwaffleAgent names the Free plan limit when long text is refused", async () => {
  mockFetch(errorResponse(402, "insufficient_credit", "Not enough credits."));
  await assert.rejects(
    () => ttsAniwaffleAgent(ttsContext({}, undefined, "あ".repeat(501))),
    rejectsWith(apiErrorType, /Not enough credits\. If .*500 characters/),
  );
  await assert.rejects(() => ttsAniwaffleAgent(ttsContext({}, undefined, "😀".repeat(300))), rejectsWith(apiErrorType, /Not enough credits\.$/));
});

test("ttsAniwaffleAgent cleans and limits error text", async () => {
  mockFetch(errorResponse(400, "invalid_request", `test-key\u0007\n${"x".repeat(5000)}`));
  await assert.rejects(
    () => ttsAniwaffleAgent(ttsContext()),
    (error: Error) => {
      const text = error.message.replace("Aniwaffle API error: ", "");
      assert.match(text, /^400 invalid_request \*\*\* x+$/);
      assert.strictEqual(text.length, 300);
      return true;
    },
  );

  mockFetch(() => new Response("<html>test-key</html>", { status: 502, statusText: "test-key" }));
  await assert.rejects(() => ttsAniwaffleAgent(ttsContext()), rejectsWith(apiErrorType, /error: 502$/));
});

test("ttsAniwaffleAgent rejects a successful response without audio", async () => {
  mockFetch(() => new Response("<html></html>", { headers: { "Content-Type": "text/html" } }));
  await assert.rejects(() => ttsAniwaffleAgent(ttsContext()), rejectsWith(invalidResponseType, /No audio data/));

  mockFetch(() => new Response(null, { headers: { "Content-Type": "audio/mpeg" } }));
  await assert.rejects(() => ttsAniwaffleAgent(ttsContext()), rejectsWith(invalidResponseType, /No audio data/));
});

test("ttsAniwaffleAgent shows only a code or fixed words for a network failure", async () => {
  const failure = (code: string) => new TypeError("fetch failed", { cause: Object.assign(new Error("Bearer test-key"), { code }) });
  const cases: [Error, RegExp][] = [
    [failure("ECONNREFUSED"), /request failed \(ECONNREFUSED\)$/],
    [failure("test-key"), /request failed \(no valid answer\)$/],
    [new DOMException("aborted", "AbortError"), /request failed \(no answer after \d+ seconds\)$/],
  ];
  for (const [error, message] of cases) {
    mockFetch(() => {
      throw error;
    });
    await assert.rejects(() => ttsAniwaffleAgent(ttsContext()), rejectsWith(apiErrorType, message));
  }
});

test("ttsAniwaffleAgent returns the cleaned error with suppressError", async () => {
  mockFetch(errorResponse(400, "invalid_voice", "Unknown voice for test-key."));
  const result = await ttsAniwaffleAgent(ttsContext({ suppressError: true }));
  assert.ok(result && "error" in result && result.error instanceof Error);
  assert.match(result.error.message, /Unknown voice for \*\*\*\.$/);
});

test("aniwaffle is a valid speech provider and makes the audio file of a beat", async () => {
  const outdir = tmpDir();
  const file = fileURLToPath(new URL("../../scripts/test/test_aniwaffle.json", import.meta.url));
  const context = await initializeContextFromFiles(getFileObject({ file, outdir }), true);
  assert.ok(context);
  assert.strictEqual(context.studio.script.speechParams.speakers.Kohana.voiceId, provider2TTSAgent.aniwaffle.defaultVoice);

  const calls = mockFetch(() => mp3Response());
  await generateBeatAudio(0, context, { settings: { ANIWAFFLE_API_KEY: "test-key" }, langs: ["ja"] });

  assert.strictEqual(calls.length, 1);
  assert.strictEqual(readdirSync(outdir, { recursive: true }).filter((name) => String(name).endsWith(".mp3")).length, 1);
});
