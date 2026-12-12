import test from "node:test";
import assert from "node:assert";
import path from "node:path";
import * as textToSpeech from "@google-cloud/text-to-speech";

import {
  googleVoiceSelection,
  googleVoiceCacheKeyParts,
  GOOGLE_TTS_DEFAULT_LANGUAGE_CODE,
  GOOGLE_TTS_DEFAULT_SSML_GENDER,
} from "../../src/utils/google_tts_voice.js";
import { ttsGoogleAgent } from "../../src/agents/tts_google_agent.js";
import { getBeatAudioPathOrUrl, audio_graph_data } from "../../src/actions/audio.js";
import { text2hash } from "../../src/utils/utils_node.js";
import { speechOptionsSchema } from "../../src/types/schema.js";
import type { SpeechOptions } from "../../src/types/index.js";
import type { GoogleTTSAgentParams } from "../../src/types/agent.js";
import { createMockContext } from "../actions/utils.js";

type VoiceSelectionParams = textToSpeech.protos.google.cloud.texttospeech.v1.IVoiceSelectionParams;

// The voice request ttsGoogleAgent built before languageCode / ssmlGender were configurable, verbatim.
const previousVoiceSelection = (voice?: string, model?: string): VoiceSelectionParams => {
  const voiceParams: VoiceSelectionParams = {
    languageCode: "en-US",
    ssmlGender: "FEMALE",
  };
  if (voice) {
    voiceParams.name = voice;
  }
  if (model) {
    voiceParams.modelName = model;
  }
  return voiceParams;
};

const VOICES = [undefined, "", "en-US-Chirp3-HD-Charon", "ja-JP-Neural2-B"];
const MODELS = [undefined, "", "gemini-2.5-flash-tts"];

test("googleVoiceSelection sends what was always sent when nothing new is set", () => {
  VOICES.forEach((voice) =>
    MODELS.forEach((model) => assert.deepStrictEqual(googleVoiceSelection({ voice, model }), previousVoiceSelection(voice, model), `${voice}/${model}`)),
  );
  assert.strictEqual(GOOGLE_TTS_DEFAULT_LANGUAGE_CODE, "en-US");
  assert.strictEqual(GOOGLE_TTS_DEFAULT_SSML_GENDER, "FEMALE");
});

test("googleVoiceSelection takes the configured language and gender", () => {
  assert.deepStrictEqual(googleVoiceSelection({ voice: "ja-JP-Neural2-B", languageCode: "ja-JP", ssmlGender: "MALE" }), {
    languageCode: "ja-JP",
    ssmlGender: "MALE",
    name: "ja-JP-Neural2-B",
  });
  assert.strictEqual(googleVoiceSelection({ languageCode: "" }).languageCode, "en-US", "an empty code keeps the default");
});

test("speechOptions accepts the Google fields and rejects an unknown gender", () => {
  assert.deepStrictEqual(speechOptionsSchema.parse({ languageCode: "ja-JP", ssmlGender: "NEUTRAL" }), { languageCode: "ja-JP", ssmlGender: "NEUTRAL" });
  assert.throws(() => speechOptionsSchema.parse({ ssmlGender: "female" }));
  assert.throws(() => speechOptionsSchema.parse({ languageCode: 1 }));
});

// The audio cache key before this change, verbatim: every existing beat must keep its file.
const previousHashString = (text: string, voiceId: string, provider: string, speechOptions: SpeechOptions, model?: string) =>
  [
    text,
    voiceId,
    speechOptions?.instruction ?? "",
    speechOptions?.speed ?? 1.0,
    provider,
    model ?? "",
    speechOptions?.decoration ?? "",
    speechOptions?.stability ?? "",
    speechOptions?.similarity_boost ?? "",
  ].join(":");

const SPEECH_OPTIONS: SpeechOptions[] = [
  {},
  { speed: 1.2 },
  { instruction: "calm", decoration: "happy" },
  { stability: 0.3, similarity_boost: 0.8, speed: 0.9 },
];

const audioFileNameFor = (speechOptions: SpeechOptions, provider: string = "google") => {
  const context = createMockContext();
  context.presentationStyle = {
    ...context.presentationStyle,
    speechParams: { speakers: { Presenter: { voiceId: "ja-JP-Neural2-B", provider, speechOptions } } },
  };
  return path.basename(String(getBeatAudioPathOrUrl("Hello", context, { text: "Hello", speaker: "Presenter" })));
};

test("the audio cache key is unchanged for every beat that sets neither field", () => {
  ["google", "openai", "elevenlabs"].forEach((provider) =>
    SPEECH_OPTIONS.forEach((speechOptions) => {
      const expected = `test_studio_${text2hash(previousHashString("Hello", "ja-JP-Neural2-B", provider, speechOptions))}.mp3`;
      assert.strictEqual(audioFileNameFor(speechOptions, provider), expected, `${provider} ${JSON.stringify(speechOptions)}`);
    }),
  );
});

test("the audio cache key changes when the language or gender changes", () => {
  const names = new Set([
    audioFileNameFor({}),
    audioFileNameFor({ languageCode: "ja-JP" }),
    audioFileNameFor({ ssmlGender: "MALE" }),
    audioFileNameFor({ languageCode: "ja-JP", ssmlGender: "MALE" }),
  ]);
  assert.strictEqual(names.size, 4);
  assert.deepStrictEqual(googleVoiceCacheKeyParts({}), []);
});

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" ? Object.fromEntries(Object.entries(value)) : undefined;

// GraphAI hands a node's inputs.params to the agent as its params.
const findTtsParams = (value: unknown): Record<string, unknown> | undefined => {
  const record = asRecord(value);
  if (!record) return undefined;
  if (record.agent === ":preprocessor.ttsAgent") {
    return asRecord(asRecord(record.inputs)?.params);
  }
  return Object.values(record)
    .map(findTtsParams)
    .find((found) => found !== undefined);
};

test("the audio graph passes the speaker's language and gender to the TTS agent", () => {
  const params = findTtsParams(audio_graph_data);
  assert.ok(params, "the TTS node must be found");
  assert.strictEqual(params.languageCode, ":preprocessor.speechOptions.languageCode");
  assert.strictEqual(params.ssmlGender, ":preprocessor.speechOptions.ssmlGender");
});

test("ttsGoogleAgent sends the configured voice selection to Google", async () => {
  const sent: VoiceSelectionParams[] = [];
  const prototype = textToSpeech.TextToSpeechClient.prototype;
  const original = prototype.synthesizeSpeech;
  Object.defineProperty(prototype, "synthesizeSpeech", {
    configurable: true,
    writable: true,
    value: async (request: textToSpeech.protos.google.cloud.texttospeech.v1.ISynthesizeSpeechRequest) => {
      sent.push(request.voice ?? {});
      return [{ audioContent: Buffer.from("mp3") }];
    },
  });
  const params = (extra: Partial<GoogleTTSAgentParams>): GoogleTTSAgentParams => ({
    voice: "ja-JP-Neural2-B",
    suppressError: false,
    speed: 1,
    model: "",
    instructions: "",
    ...extra,
  });
  try {
    const run = (extra: Partial<GoogleTTSAgentParams>) =>
      ttsGoogleAgent({
        namedInputs: { text: "こんにちは" },
        params: params(extra),
        filterParams: {},
        debugInfo: { verbose: false, nodeId: "t", retry: 0, state: "", subGraphs: new Map() },
      });
    await run({});
    await run({ languageCode: "ja-JP", ssmlGender: "MALE" });
  } finally {
    Object.defineProperty(prototype, "synthesizeSpeech", { configurable: true, writable: true, value: original });
  }
  assert.deepStrictEqual(sent, [
    { languageCode: "en-US", ssmlGender: "FEMALE", name: "ja-JP-Neural2-B" },
    { languageCode: "ja-JP", ssmlGender: "MALE", name: "ja-JP-Neural2-B" },
  ]);
});
