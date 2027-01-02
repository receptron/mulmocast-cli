import test from "node:test";
import assert from "node:assert";
import { assertDeepResearchSearchKeys, researchSearchAgentName } from "../../src/tools/deep_research.js";

test("researchSearchAgentName defaults to Tavily and keeps Keenable opt-in", () => {
  assert.equal(researchSearchAgentName({ KEENABLE_API_KEY: "k", TAVILY_API_KEY: "t" }), "tavilySearchAgent");
  assert.equal(researchSearchAgentName({ TAVILY_API_KEY: "t" }), "tavilySearchAgent");
  assert.equal(researchSearchAgentName({ KEENABLE_API_KEY: "k" }), "keenableSearchAgent");
  assert.equal(researchSearchAgentName({}), "tavilySearchAgent");
});

test("researchSearchAgentName respects MULMO_DEEP_RESEARCH_SEARCH", () => {
  assert.equal(researchSearchAgentName({ MULMO_DEEP_RESEARCH_SEARCH: "keenable", KEENABLE_API_KEY: "k", TAVILY_API_KEY: "t" }), "keenableSearchAgent");
  assert.equal(researchSearchAgentName({ MULMO_DEEP_RESEARCH_SEARCH: "tavily", KEENABLE_API_KEY: "k" }), "tavilySearchAgent");
});

test("assertDeepResearchSearchKeys names both env vars when neither is set", () => {
  assert.throws(
    () => assertDeepResearchSearchKeys({}),
    (error: Error) => error.message.includes("TAVILY_API_KEY") && error.message.includes("KEENABLE_API_KEY"),
  );
});

test("assertDeepResearchSearchKeys requires the selected provider key", () => {
  assert.throws(() => assertDeepResearchSearchKeys({ MULMO_DEEP_RESEARCH_SEARCH: "keenable" }), /KEENABLE_API_KEY/);
  assert.throws(() => assertDeepResearchSearchKeys({ MULMO_DEEP_RESEARCH_SEARCH: "tavily" }), /TAVILY_API_KEY/);
});

test("assertDeepResearchSearchKeys rejects unknown MULMO_DEEP_RESEARCH_SEARCH values", () => {
  assert.throws(
    () => assertDeepResearchSearchKeys({ MULMO_DEEP_RESEARCH_SEARCH: "keenalbe", KEENABLE_API_KEY: "k", TAVILY_API_KEY: "t" }),
    /Unknown MULMO_DEEP_RESEARCH_SEARCH value "keenalbe"/,
  );
  assert.doesNotThrow(() => assertDeepResearchSearchKeys({ MULMO_DEEP_RESEARCH_SEARCH: "Keenable", KEENABLE_API_KEY: "k" }));
});

test("WebRouter is used only when MULMO_DEEP_RESEARCH_SEARCH=webrouter and needs no key", () => {
  assert.equal(researchSearchAgentName({ MULMO_DEEP_RESEARCH_SEARCH: "webrouter", TAVILY_API_KEY: "t", KEENABLE_API_KEY: "k" }), "webRouterSearchAgent");
  assert.equal(researchSearchAgentName({ MULMO_DEEP_RESEARCH_SEARCH: "WebRouter" }), "webRouterSearchAgent");
  assert.equal(researchSearchAgentName({}), "tavilySearchAgent");
  assert.doesNotThrow(() => assertDeepResearchSearchKeys({ MULMO_DEEP_RESEARCH_SEARCH: "webrouter" }));
});
