import type { GoogleGenAIOptions } from "@google/genai";

// @google/genai 3 defaults the Gemini API to v1, where the -preview models and generateVideos are unavailable.
export const GEMINI_API_VERSION = "v1beta";

export const geminiApiKeyClientOptions = (apiKey: string, timeout_ms: number): GoogleGenAIOptions => ({
  apiKey,
  apiVersion: GEMINI_API_VERSION,
  httpOptions: { timeout: timeout_ms },
});
