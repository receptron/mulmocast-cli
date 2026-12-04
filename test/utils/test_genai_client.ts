import test from "node:test";
import assert from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GEMINI_API_VERSION, geminiApiKeyClientOptions } from "../../src/utils/genai_client.js";

const TIMEOUT_MS = 1234;
const agentsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/agents");

const constructorCalls = (source: string): string[] => {
  const marker = "new GoogleGenAI(";
  return source
    .split(marker)
    .slice(1)
    .map((rest) => rest.slice(0, rest.indexOf(";")));
};

test("geminiApiKeyClientOptions pins the Gemini API to v1beta", () => {
  assert.strictEqual(GEMINI_API_VERSION, "v1beta");
  assert.deepStrictEqual(geminiApiKeyClientOptions("key", TIMEOUT_MS), {
    apiKey: "key",
    apiVersion: "v1beta",
    httpOptions: { timeout: TIMEOUT_MS },
  });
});

// Permitted forms only: a Vertex client, or an API-key client built by geminiApiKeyClientOptions.
// This deliberately rejects any other constructor shape, including safe ones, so a new client cannot silently fall back to v1.
test("every GoogleGenAI client in src/agents is Vertex or uses geminiApiKeyClientOptions", () => {
  const calls = readdirSync(agentsDir)
    .filter((file) => file.endsWith(".ts"))
    .flatMap((file) => constructorCalls(readFileSync(path.join(agentsDir, file), "utf8")).map((call) => ({ file, call })));
  assert.ok(calls.length > 0, "expected GoogleGenAI constructors in src/agents");
  const apiKeyClients = calls.filter(({ call }) => call.startsWith("geminiApiKeyClientOptions("));
  const offenders = calls.filter(({ call }) => !call.startsWith("geminiApiKeyClientOptions(") && !/vertexai:\s*true/.test(call));
  assert.deepStrictEqual(offenders, []);
  assert.deepStrictEqual(apiKeyClients.map(({ file }) => file).sort(), ["image_genai_agent.ts", "movie_genai_agent.ts", "tts_gemini_agent.ts"]);
});
