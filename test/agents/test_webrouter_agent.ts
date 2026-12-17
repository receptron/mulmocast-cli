import test from "node:test";
import assert from "node:assert";
import { tmpdir } from "node:os";
import { parseWebRouterOutput, webRouterArgs, webRouterEnv, webRouterExecOptions } from "../../src/agents/webrouter_agent.js";

test("webRouterEnv passes no API keys to the WebRouter CLI", () => {
  const env = webRouterEnv({
    PATH: "/usr/bin",
    HOME: "/home/u",
    HTTPS_PROXY: "https://proxy",
    LOCALAPPDATA: "C:\\Users\\u\\AppData\\Local",
    OPENAI_API_KEY: "sk-test",
    TAVILY_API_KEY: "t",
    KEENABLE_API_KEY: "k",
    NIMBLE_API_KEY: "n",
  });
  assert.deepEqual(env, { PATH: "/usr/bin", HOME: "/home/u", HTTPS_PROXY: "https://proxy", LOCALAPPDATA: "C:\\Users\\u\\AppData\\Local" });
});

test("webRouterArgs pins the package, skips data APIs and ends options before the query", () => {
  const args = webRouterArgs("--help me", 3);
  assert.deepEqual(args.slice(0, 6), ["--python", ">=3.11", "--from", "webrouter>=0.19,<0.20", "webrouter", "search"]);
  assert.ok(args.includes("--no-data-apis"));
  assert.equal(args[args.indexOf("-n") + 1], "3");
  assert.deepEqual(args.slice(-2), ["--", "--help me"]);
});

test("parseWebRouterOutput maps results and keeps only http(s) links", () => {
  const stdout = JSON.stringify({
    results: [
      { title: "T", url: "https://example.com", description: "D", content: "C", published_date: "2026-12-01" },
      { title: "Relative", url: "/go/v1/x", description: "R" },
      { title: "No URL", description: "N" },
      { title: null, url: "https://example.org", description: "", content: "Body" },
    ],
  });
  assert.deepEqual(parseWebRouterOutput("q", stdout), {
    query: "q",
    results: [
      { title: "T", url: "https://example.com", content: "D", published_date: "2026-12-01" },
      { title: "", url: "https://example.org", content: "Body" },
    ],
  });
});

test("parseWebRouterOutput rejects output without a results list", () => {
  assert.throws(() => parseWebRouterOutput("q", JSON.stringify({ error: "x" })), /Invalid WebRouter output/);
});

test("webRouterExecOptions runs the CLI from the temp directory with the allowlisted env", () => {
  const options = webRouterExecOptions();
  assert.equal(options.cwd, tmpdir());
  assert.ok(!("OPENAI_API_KEY" in options.env));
  assert.ok(options.timeout > 0);
});
