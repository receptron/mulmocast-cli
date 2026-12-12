import type { protos } from "@google-cloud/text-to-speech";
import type { SpeechOptions } from "../types/index.js";

type VoiceSelectionParams = protos.google.cloud.texttospeech.v1.IVoiceSelectionParams;

export const GOOGLE_TTS_DEFAULT_LANGUAGE_CODE = "en-US";
export const GOOGLE_TTS_DEFAULT_SSML_GENDER = "FEMALE";

export type GoogleVoiceOptions = Pick<SpeechOptions, "languageCode" | "ssmlGender"> & {
  voice?: string;
  model?: string;
};

// The defaults are what every Google speaker has always been sent; a voice name picks the voice.
export const googleVoiceSelection = ({ voice, model, languageCode, ssmlGender }: GoogleVoiceOptions): VoiceSelectionParams => ({
  languageCode: languageCode || GOOGLE_TTS_DEFAULT_LANGUAGE_CODE,
  ssmlGender: ssmlGender || GOOGLE_TTS_DEFAULT_SSML_GENDER,
  ...(voice ? { name: voice } : {}),
  ...(model ? { modelName: model } : {}),
});

// Appended to the audio cache key only when set, so the cache key of every existing beat is unchanged.
export const googleVoiceCacheKeyParts = ({ languageCode, ssmlGender }: Pick<SpeechOptions, "languageCode" | "ssmlGender">): string[] =>
  languageCode || ssmlGender ? [languageCode ?? "", ssmlGender ?? ""] : [];
