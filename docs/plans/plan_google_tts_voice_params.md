# Plan: Google TTS language and gender in speechOptions (#684)

## Problem

`ttsGoogleAgent` always sends `languageCode: "en-US"` and `ssmlGender: "FEMALE"` (marked `TODO: Make this configurable`). A voice name usually fixes both, but a voice-less request, or a voice whose language differs from the hard-coded code, has no way to say what it wants.

## Change

- `speechOptionsSchema`: optional `languageCode` (string) and `ssmlGender` (`MALE` / `FEMALE` / `NEUTRAL` / `SSML_VOICE_GENDER_UNSPECIFIED`), set per speaker or per beat like the other speech options.
- `src/utils/google_tts_voice.ts` (pure): `googleVoiceSelection` builds the `voice` request; `googleVoiceCacheKeyParts` adds the two values to the audio cache key.
- `audio.ts` passes both to the TTS agent; `ttsGoogleAgent` uses `googleVoiceSelection`.
- Docs: `docs/vertexai_en.md` / `docs/vertexai_ja.md` TTS section.

## Why it has no side effect

- Unset, the request is exactly what was sent before: the test runs the old construction verbatim beside the new one over voice × model combinations.
- The cache key gains parts only when one of the two is set, so every existing beat keeps its audio file (tested against the old key formula for google / openai / elevenlabs speakers).
- Other providers ignore the two params.

## Tests

`test/agents/test_google_tts_voice.ts`: old vs new voice request; configured values; schema accepts/rejects; cache key unchanged when unset and distinct when set; the audio graph passes both params; `ttsGoogleAgent` sends them to a stubbed `synthesizeSpeech`.
