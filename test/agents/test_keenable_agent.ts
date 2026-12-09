import test from "node:test";
import assert from "node:assert";
import keenableSearchAgentInfo from "../../src/agents/keenable_agent.js";
import { agentCallContext } from "../fixtures.js";

type FetchInit = Parameters<typeof fetch>[1];

test("keenableSearchAgent maps Keenable results to title/url/content", async (t) => {
  const calls: { url: string; init: FetchInit }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: FetchInit) => {
    calls.push({ url, init });
    return Response.json({ results: [{ title: "T", url: "https://example.com", snippet: "S", published_at: "2026-11-01" }] });
  });

  const result = await keenableSearchAgentInfo.agent({
    ...agentCallContext,
    params: { apiKey: "k-key", max_results: 3 },
    namedInputs: { query: "q" },
  });

  assert.equal(calls[0].url, "https://api.keenable.ai/v1/search");
  assert.equal(new Headers(calls[0].init?.headers).get("X-API-Key"), "k-key");
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { query: "q", max_results: 3 });
  assert.ok(calls[0].init?.signal instanceof AbortSignal);
  assert.deepEqual(result, {
    query: "q",
    results: [{ title: "T", url: "https://example.com", content: "S", published_date: "2026-11-01" }],
  });
});

test("keenableSearchAgent omits mode by default and sends it when set", async (t) => {
  const bodies: unknown[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: FetchInit) => {
    bodies.push(JSON.parse(String(init?.body)));
    return Response.json({ results: [] });
  });

  await keenableSearchAgentInfo.agent({
    ...agentCallContext,
    params: { apiKey: "k" },
    namedInputs: { query: "q" },
  });
  assert.deepEqual(bodies[0], { query: "q", max_results: 5 });

  await keenableSearchAgentInfo.agent({
    ...agentCallContext,
    params: { apiKey: "k", mode: "pro" },
    namedInputs: { query: "q2" },
  });
  assert.deepEqual(bodies[1], { query: "q2", max_results: 5, mode: "pro" });
});

test("keenableSearchAgent skips results without a url", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      results: [{ title: "No URL" }, { title: "Empty URL", url: "" }, { title: "OK", url: "https://example.com", snippet: "x" }],
    }),
  );

  const result = await keenableSearchAgentInfo.agent({
    ...agentCallContext,
    params: { apiKey: "k" },
    namedInputs: { query: "q" },
  });

  assert.equal(result.results.length, 1);
  assert.equal(result.results[0]?.url, "https://example.com");
});

test("keenableSearchAgent rejects missing API key", async () => {
  const saved = process.env.KEENABLE_API_KEY;
  delete process.env.KEENABLE_API_KEY;
  try {
    await assert.rejects(keenableSearchAgentInfo.agent({ ...agentCallContext, params: {}, namedInputs: { query: "q" } }), /KEENABLE_API_KEY/);
  } finally {
    if (saved === undefined) {
      delete process.env.KEENABLE_API_KEY;
    } else {
      process.env.KEENABLE_API_KEY = saved;
    }
  }
});

test("keenableSearchAgent rejects null API responses", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json(null));

  await assert.rejects(
    keenableSearchAgentInfo.agent({ ...agentCallContext, params: { apiKey: "k" }, namedInputs: { query: "q" } }),
    /Invalid Keenable API response/,
  );
});

test("keenableSearchAgent rejects non-array results", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ results: "not-an-array" }));

  await assert.rejects(
    keenableSearchAgentInfo.agent({ ...agentCallContext, params: { apiKey: "k" }, namedInputs: { query: "q" } }),
    /Invalid Keenable API response/,
  );
});

test("keenableSearchAgent rejects a response without results", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({}));

  await assert.rejects(
    keenableSearchAgentInfo.agent({ ...agentCallContext, params: { apiKey: "k" }, namedInputs: { query: "q" } }),
    /Invalid Keenable API response/,
  );
});

test("keenableSearchAgent surfaces HTTP errors with response body", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("invalid api key", { status: 401 }));

  await assert.rejects(
    keenableSearchAgentInfo.agent({ ...agentCallContext, params: { apiKey: "bad" }, namedInputs: { query: "q" } }),
    /Keenable search failed: HTTP 401: invalid api key/,
  );
});

test("keenableSearchAgent reports request timeouts through the same error path", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
  });

  await assert.rejects(
    keenableSearchAgentInfo.agent({ ...agentCallContext, params: { apiKey: "k" }, namedInputs: { query: "q" } }),
    /Keenable search failed: The operation was aborted due to timeout/,
  );
});
