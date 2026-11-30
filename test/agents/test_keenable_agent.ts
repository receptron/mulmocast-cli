import test from "node:test";
import assert from "node:assert";
import keenableSearchAgentInfo, { researchSearchAgentName } from "../../src/agents/keenable_agent.js";
import { agentCallContext } from "../fixtures.js";

type FetchInit = Parameters<typeof fetch>[1];

test("researchSearchAgentName prefers Keenable and keeps Tavily for Tavily-only setups", () => {
  assert.equal(researchSearchAgentName({ KEENABLE_API_KEY: "k", TAVILY_API_KEY: "t" }), "keenableSearchAgent");
  assert.equal(researchSearchAgentName({ TAVILY_API_KEY: "t" }), "tavilySearchAgent");
  assert.equal(researchSearchAgentName({}), "keenableSearchAgent");
});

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
  assert.equal((calls[0].init?.headers as Record<string, string>)["X-API-Key"], "k-key");
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { query: "q", mode: "realtime", max_results: 3 });
  assert.ok(calls[0].init?.signal instanceof AbortSignal);
  assert.deepEqual(result, {
    query: "q",
    results: [{ title: "T", url: "https://example.com", content: "S", published_date: "2026-11-01" }],
  });
});

test("keenableSearchAgent surfaces HTTP errors", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("nope", { status: 401 }));

  await assert.rejects(
    keenableSearchAgentInfo.agent({ ...agentCallContext, params: { apiKey: "bad" }, namedInputs: { query: "q" } }),
    /Keenable search failed: HTTP 401/,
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
