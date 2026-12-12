# Changelog

All notable changes to this project will be documented in this file.

## [2.28.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.28.0) (2026-12-12)

- **`hollywood_presentation` template** (#1686, closes #1683): a business presentation (textSlide, markdown, mermaid, chart) with Hollywood-trailer sound design. The sounds are JingleScript scores in each beat's `soundEffects`: a braam on the opening, a riser into a boom on the key reveal, a dread drone under tension, whooshes between sections, a bell on the close. A test checks every JingleScript score in `scripts/templates`
- **Headless-browser timeouts** (#1687, closes #1366): `MULMO_PUPPETEER_PROTOCOL_TIMEOUT_MS` sets Puppeteer's `protocolTimeout` for every browser mulmocast launches (default unchanged, 180 seconds). A screenshot that times out is retried twice before the beat fails. See README "Headless-browser timeouts on a slow machine"
- **Escaping in PDF and markdown output** (#1688, closes #1535): the PDF page's image `src`, `<html lang>` and `<title>` are HTML-escaped. `mulmo markdown` writes an image path containing spaces, parentheses, control characters or a backslash escape in the `<…>` form, so it renders instead of breaking the link. Ordinary output is unchanged

📦 **npm**: [`mulmocast@2.28.0`](https://www.npmjs.com/package/mulmocast/v/2.28.0)

## [2.27.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.27.1) (2026-12-12)

- **Dependency updates** (#1684): `jinglescript` ^1.8.0, `@inquirer/input` / `@inquirer/select` 6 (same Node floor as mulmocast), `@google/genai` ^3.9.0, `@google-cloud/text-to-speech` ^7.3.0, `jsdom` ^31.2.0, `puppeteer` ^26.1.0, remotion 4.0.549, and other minor/patch updates. `yarn audit`: 0 vulnerabilities

📦 **npm**: [`mulmocast@2.27.1`](https://www.npmjs.com/package/mulmocast/v/2.27.1)

## [2.27.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.27.0) (2026-12-10)

- **OpenRouter in `estimateUsage`** (#1680, closes #1674): OpenRouter speakers now get a `tts` record (billed per character), and OpenRouter images and HTML slides get priced estimates. Prices come from OpenRouter's public model list: TTS, `openai/gpt-image-*`, Seedream 5.0 (per image) and the OpenRouter LLM list. FLUX and Gemini image models report `imageCount` without `costUSD`, because their price depends on the output resolution
- **Provider-reported cost at runtime** (#1680): `AgentUsage` / `UsageRecord` gain an optional `costUSD`. The OpenRouter image agent records OpenRouter's `usage.cost`, and so do `openRouterAgent` LLM calls when the response includes it
- **`@mulmocast/types` 2.27.0**: includes `costUSD` and the OpenRouter pricing data
- `docs/api.md`: OpenRouter rows in the usage table; Known gaps now notes that no provider's estimate counts reference-image input

📦 **npm**: [`mulmocast@2.27.0`](https://www.npmjs.com/package/mulmocast/v/2.27.0), [`@mulmocast/types@2.27.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.27.0)

## [2.26.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.26.0) (2026-12-10)

- **OpenRouter provider** (#1673, thanks @emaliahiggins): `provider: "openrouter"` (`OPENROUTER_API_KEY`) for LLM, image generation and TTS. Optional `OPENROUTER_BASE_URL` and per-agent key overrides (`LLM_` / `IMAGE_` / `TTS_OPENROUTER_API_KEY`); existing OpenAI / Gemini / ElevenLabs settings are untouched. `estimateUsage` does not cover OpenRouter yet (#1674)
- **Keenable web search for deep research** (#1670, thanks @KGKallasmaa): opt-in `keenableSearchAgent`. Tavily stays the default; Keenable is used when only `KEENABLE_API_KEY` is set or `MULMO_DEEP_RESEARCH_SEARCH=keenable`. An unknown `MULMO_DEEP_RESEARCH_SEARCH` value is now an error
- **Anthropic default `claude-sonnet-5-5`** (#1678): scripts using `provider: "anthropic"` without a `model` now run on `claude-sonnet-5-5`. `@graphai/anthropic_agent` `^2.1.2` no longer sends `temperature` unless set, which newer Claude models reject. The retired `claude-sonnet-4-5-20250929` is removed from the model list (#1676)
- **OpenAI model data** (#1675): `gpt-5.6-sol` priced at the standard rate (the promotional price ended); `gpt-5`, which shuts down on 2026-12-11, removed from the model list
- **`@mulmocast/types` 2.26.0**: includes the OpenRouter provider entries and the model/pricing updates above
- Dropped the unused `tar` resolution, which cleared the open Dependabot `tar` alerts (#1677)

📦 **npm**: [`mulmocast@2.26.0`](https://www.npmjs.com/package/mulmocast/v/2.26.0), [`@mulmocast/types@2.26.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.26.0)

## [2.25.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.25.0) (2026-12-05)

- **puppeteer 26** (#1671): mulmocast, `mulmocast-vision` and `avatarscript` all use puppeteer 26 (Chrome 158), so one puppeteer and one Chrome are installed. `mulmocast-vision` moves to `^2.0.0` (2.0.0 is 1.0.12 on puppeteer 26). If you install Chrome by hand (`npx puppeteer browsers install chrome`), run it again after upgrading
- **Avatars need avatarscript 0.7** (#1671): the `avatarscript` peer range is now `^0.7.1` (was `^0.5.0`). Projects with avatars should run `npm install avatarscript@^0.7.1`. The optional `three` peer (remotion 3D) is now `^0.187.0`
- **Slides use deck 3** (#1671): `@mulmocast/deck` `^3.0.0` refreshes the default slide look (card rows, type scale, timeline), so rendered slides look different from 2.24.0
- **`@google/genai` 3** (#1671): the Gemini API clients now ask for `v1beta` explicitly, because genai 3 defaults to `v1`, where the default TTS model (`gemini-3.8-flash-tts`), the `-preview` models and Veo are not available. Vertex AI is unchanged
- **`@mulmocast/types` 2.25.0**: rebuilt against `@mulmocast/deck` `^3.0.0`, the same range as `mulmocast`
- `yarn audit` is clean (`minimatch` and `ws` resolutions); dependency updates (#1669, #1671, #1665, #1666, #1667)

📦 **npm**: [`mulmocast@2.25.0`](https://www.npmjs.com/package/mulmocast/v/2.25.0), [`@mulmocast/types@2.25.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.25.0)

## [2.24.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.24.0) (2026-10-27)

- **Singing avatars: a beat's voice from a JingleScript score** (#1657): `beat.audio` accepts `{ "type": "jinglescript", "score": { … } }`, a third kind next to `audio` and `midi`. The score is rendered (and cached by its hash) and used as the beat's voice instead of TTS; a track with `"sing": { "engine": "neutrino" }` is sung by your local NEUTRINO (`NEUTRINO_DIR`, default `/Applications/NEUTRINO`). The beat's `text` stays the words, so captions and avatar lip sync follow the lyrics. Sample: [`scripts/test/test_avatar_singing.json`](https://github.com/receptron/mulmocast-cli/blob/main/scripts/test/test_avatar_singing.json)
- **JingleScript 1.0** (#1657): `render()` now runs on a worker thread, so long renders and NEUTRINO vocals no longer block the process
- **`@mulmocast/types` 2.24.0**: carries the new beat audio schema and raises zod to `^4.6.7`, the same range as `mulmocast`
- **LICENSE file** (#1653): the AGPL-3.0 text is now at the repository root (the license itself is unchanged)
- Dependency updates (#1654, #1663, #1655, #1656, #1658, #1660, #1662)

📦 **npm**: [`mulmocast@2.24.0`](https://www.npmjs.com/package/mulmocast/v/2.24.0), [`@mulmocast/types@2.24.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.24.0)

## [2.23.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.23.0) (2026-10-15)

- **Avatars need avatarscript 0.5** (#1651, #1650): the `avatarscript` peer range is now `^0.5.0`, the version this repository is built and tested with. It said `^0.4.0`, which excludes 0.5, so `npm install mulmocast avatarscript onnxruntime-node` installed 0.4.1. Projects with avatars should upgrade avatarscript (`npm install avatarscript@^0.5.0`). A test now fails whenever a devDependency's range falls outside the peer range users are told to install
- **JingleScript 0.8** (#1648): adds recorded CC0 sound effects (`ding`, `glass`, `metal`, `punch`, `book`, `door`, `dice`, `cards`, `cloth`, more `footsteps`) usable in `soundEffects` scores, and makes `grandpiano` play like a piano (re-striking damps the ringing note, `len` releases the key, a sustain `pedal`). Scores that use `grandpiano` may sound different
- **Avatar guide** (#1649): [`docs/avatar.md`](https://github.com/receptron/mulmocast-cli/blob/main/docs/avatar.md) — installing the optional packages, the five ready-made avatars, making your own with mesh-avatar-studio, `avatarParams`, and troubleshooting
- Dependency updates (#1648)

📦 **npm**: [`mulmocast@2.23.0`](https://www.npmjs.com/package/mulmocast/v/2.23.0)

## [2.22.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.22.1) (2026-10-15)

- **Image-only renders no longer need ffmpeg** (#1646, #1645): `audioChecker` probed the generated still PNG with ffprobe for every beat without a movie, so `mulmo images` (and `generateBeatImage`) failed with `Cannot find ffprobe` after writing the image. It now probes the movie file when there is one, and a file in the image slot only when it is not a still image. `hasMovieAudio` is unchanged; movies, `moviePrompt`, lip sync and animated beats still need ffmpeg

📦 **npm**: [`mulmocast@2.22.1`](https://www.npmjs.com/package/mulmocast/v/2.22.1)

## [2.22.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.22.0) (2026-10-14)

- **Browser: background images and slide branding in `beatToHtml`** (#1642, #1640): new `BeatHtmlOptions` — `backgroundImage` (deck-level default; a beat's own `image.backgroundImage` / `null` still wins), `branding` (deck-level slide branding) and `resolveMediaUrl` (maps a media source to a URL the host can load). `textSlide`, `markdown`, `chart` and `mermaid` beats draw the background, and `slide` beats draw branding, as the PNG path does. Page-level rules come back in the new `BeatHtmlFragment.documentCss`
- **Browser: scripted and animated `html_tailwind` beats** (#1643, #1641): the fragment now carries `documentScript` — the animation runtime, `window.__MULMO` frame state, the author script and the final-frame draw — so a host that injects `html`, `css`, `documentCss` and `documentScript` into one document gets the same final frame as the PNG. `html` itself stays script-free; a script-only beat returns `html: ""`
- The PNG / movie output is unchanged

📦 **npm**: [`mulmocast@2.22.0`](https://www.npmjs.com/package/mulmocast/v/2.22.0)

## [2.21.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.21.0) (2026-10-13)

- **Browser: chart / mermaid beats drawn by `@mulmocast/deck`** (#1635, #1634): `beatToHtml` (`mulmocast/browser`) now renders a standalone `chart` or `mermaid` beat as a one-block deck `figure` slide, so it is themed like `slide` beats (`slideTheme`, else `corporate`) and fills the slide — previously a fixed-height card styled only by host Tailwind. The fragment now carries `css` (scoped) and its element ids become `<idPrefix>-slide-chart-0` / `-mermaid-0`, still stable per beat. Hosts need `slideUtilityCss` for these beats too, and should drive charts with `maintainAspectRatio: false` so they fill the box (see `docs/api.md`). The PNG / movie path is unchanged and keeps its own templates
- **`@mulmocast/deck` 2.1.0** (#1635): `slide` beats can use the new `figure` layout (one chart or mermaid block filling the slide, in PNG output too); a chart type named after an `Object.prototype` member no longer emits a bogus plugin `<script>`; fragment ids are stable per `scopeClass`. The bundled schema (`assets/schemas/mulmo_script.json`) is regenerated accordingly
- **Playground**: [receptron.github.io/mulmocast-beat-editor](https://receptron.github.io/mulmocast-beat-editor/) renders MulmoScripts in the browser with `beatToHtml`, and accepts a pasted script
- **`@mulmocast/types` 2.21.0** (published 2026-10-14): `@mulmocast/types` was left at 2.19.0 on the reasoning that `src/types/` had not changed, but its type definitions inline `@mulmocast/deck`'s slide types at build time, so they lacked the `figure` layout and a `MulmoStudioContext` from `mulmocast` 2.21.0 no longer assigned to the one from `@mulmocast/types` (TS2322). Rebuilt against deck 2.1.0; its `@mulmocast/deck` dependency is now `^2.1.0` and `zod` `^4.6.5` (deck 2.1.0's own requirement — with the older zod, deck got a nested copy and the types package did not build)

📦 **npm**: [`mulmocast@2.21.0`](https://www.npmjs.com/package/mulmocast/v/2.21.0), [`@mulmocast/types@2.21.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.21.0)

## [2.20.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.20.0) (2026-10-11)

- **Node 22.22.2+, 24.15+ or 26+ required** (#1632): `jsdom` 30 drops Node 20 and raises the patch floors of the 22 and 24 lines, so `engines.node` is now `^22.22.2 || ^24.15.0 || >=26.0.0` (it was `>=22.13.0`). `yarn install` refuses older patch releases; CI's `22.x` / `24.x` are unaffected
- **Dependencies** (#1630, #1631, #1632): `@google-cloud/text-to-speech` 7 (`google-gax` 6; Node 22 floor only), `dotenv` 18 (`.env.vault` and preloading removed upstream, neither used), `jsdom` 30, `jinglescript` 0.7 (a score can carry `author` / `copyright`, written to the audio and MIDI tags), plus `@google/genai`, `puppeteer`, remotion and tooling updates. No behaviour change intended

📦 **npm**: [`mulmocast@2.20.0`](https://www.npmjs.com/package/mulmocast/v/2.20.0)

## [2.19.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.19.0) (2026-10-09)

- **Beat sound effects** (#1625): `beat.soundEffects` plays sound effects inside a beat at a chosen time (`startAt`) and `volume`, several per beat, optionally cut to a `duration` or looped. Sources are a url or path; no sounds are bundled (CC0 sounds are in [mulmocast-media/soundeffects](https://github.com/receptron/mulmocast-media/tree/main/soundeffects)). Distinct from `soundEffectPrompt`
- **JingleScript scores as sound effect sources** (#1626, #1627, #1628): a sound effect's `source` can be `{ "kind": "jinglescript", "score": … }`, a [JingleScript](https://github.com/receptron/jinglescript) score synthesized locally, so an LLM writing a MulmoScript can write its jingles in the same JSON. `startAt` counts from when the beat appears on screen, matching html_tailwind animations (for the first beat this moves effects `introPadding` earlier than in #1625). jinglescript is at 0.6.0, which adds `grandpiano`, a recorded piano; its samples download on first use (about 1.2 MB per note) and are cached by jinglescript (`$JINGLESCRIPT_CACHE`, else `~/.cache/jinglescript`)
- **avatarscript 0.4.0** (#1624): held phrase endings no longer close the avatar's mouth early

📦 **npm**: [`mulmocast@2.19.0`](https://www.npmjs.com/package/mulmocast/v/2.19.0), [`@mulmocast/types@2.19.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.19.0)

## [2.18.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.18.0) (2026-10-08)

- **Gemini API video: `gemini-omni-1.1-flash` is the new default** (#1620; #1616). The Veo 3.1 previews (`veo-3.1-generate-preview`, `veo-3.1-lite-generate-preview`) shut down on 2026-10-22 and are removed; a script that still names one gets an error pointing at the replacement. Beats longer than 10 seconds are extended in even segments, up to 40 seconds. Vertex AI keeps `veo-3.1-generate-001`. On Google, `referenceImages` now need Vertex AI
- **Strict network mode for the HTML renderers and PDF** (#1621; #1594): `--strict-network` (or `MULMO_STRICT_NETWORK=1`, or `context.strictNetwork`) lets the headless browser load only files in the script's folder and the output folders, `data:` / `blob:` URLs, and the CDN files mulmocast's templates use. Everything else is blocked and logged, including fetch, WebSocket, WebRTC, popups and preconnect. `vision` beats are refused in strict mode. Default behaviour is unchanged. `kind: "path"` media are not restricted yet (#1622)

📦 **npm**: [`mulmocast@2.18.0`](https://www.npmjs.com/package/mulmocast/v/2.18.0), [`@mulmocast/types@2.18.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.18.0)

## [2.17.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.17.0) (2026-10-07)

- **Gemini 3.8 TTS** (#1617; #1582): `gemini-3.8-flash-tts` and `gemini-3.8-flash-lite-tts` are supported through the Interactions API, and **the Gemini TTS default is now `gemini-3.8-flash-tts`** (the 2.5 preview TTS models shut down on 2026-11-17). Speaker direction (`instructions`) is sent as a style annotation instead of being written into the prompt; the 2.5 models keep the old path
- **GPT Image 2.5 quality** (#1618; #1605): the 2.5 models render their default quality at low, so an unset `imageParams.quality` is now sent as `"high"` (the look `gpt-image-1` gave). An explicit value, `"auto"` included, is sent as written. Generated reference images now honour `imageParams.quality` and `moderation`, and `--estimate` counts an explicit `"auto"` on 2.5 as low

📦 **npm**: [`mulmocast@2.17.0`](https://www.npmjs.com/package/mulmocast/v/2.17.0), [`@mulmocast/types@2.17.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.17.0)

## [2.16.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.16.0) (2026-10-07)

- **Default models moved off shut-down and deprecated ones** (#1611, #1612, #1613, #1614; #1605, #1610). Every replacement was checked against the provider's model-list API and with real calls:
  - OpenAI image: `gpt-image-1` (shuts down 2026-10-23) → `gpt-image-2.5-sunburst`; `gpt-image-2.5-sunburst` / `-flare` take the GPT Image path (`quality`, `moderation`, `images.edit` for references)
  - OpenAI LLM: `gpt-5` → `gpt-5.6-sol` (the 5.6 family is added)
  - Google video: `veo-2.0-generate-001` (already 404) → `veo-3.1-generate-preview`, and `veo-3.1-generate-001` on Vertex AI. **Google video beats with the default model now have sound** (Veo 3.1 always generates audio)
  - Google image: `gemini-2.5-flash-image` → `gemini-3.1-flash-lite-image`; GA `gemini-3.1-flash-image` / `gemini-3-pro-image` added
  - Gemini LLM: `gemini-2.5-flash` → `gemini-3.8-flash`
  - Groq: `llama-3.1-8b-instant` (already 404) → `openai/gpt-oss-20b`; the Llama / DeepSeek models are removed
  - Anthropic: `claude-sonnet-4-5` (retires 2026-11-30) → `claude-sonnet-4-6`; the retired 4.0 / 4.1 models are removed. `claude-sonnet-5-5` waits on receptron/graphai#1359
  - Replicate: `kwaivgi/kling-v1.6-pro` (404) removed
- **Gemini image models are routed by name**: every `gemini-*` image model goes through `generateContent` (it was three hard-coded names, so new models fell into the Imagen branch)
- **Vertex AI**:
  - global-only image models (including the new default) use `global` when `vertexai_location` is omitted
  - generated reference images / movies now use the beats' Vertex AI target
- **`--estimate`**:
  - prices refreshed (ElevenLabs, Replicate video; new rows for the new defaults)
  - Veo 3.1 clips extended past 8 s are counted in full
- **remotion scenes are kept off the network** (#1609, #1594), always on. HTTP(S) is blocked except the render's own bundle server; `WebSocket` / `EventSource` are blocked by CSP; WebRTC is removed in every frame. remotion's own server cannot be used as a way out either: `/proxy` is blocked, only `/` and `/index.html` load as documents, and `<Audio>` / `<Video>` sources are not downloaded. The browser is opened once per render
- The Gemini TTS default stays on 2.5 until 3.8 TTS (WAV responses, `speech_metadata`) is supported (#1582)

📦 **npm**: [`mulmocast@2.16.0`](https://www.npmjs.com/package/mulmocast/v/2.16.0), [`@mulmocast/types@2.16.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.16.0)

## [2.15.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.15.0) (2026-10-07)

- **`renderRemotionFrames()` in `mulmocast/remotion`** (#1603, #1602): render a Remotion component (TSX source) at fixed fractions of its length as PNGs, with no script and no audio, so a host's agent can review the scene it wrote. `code`, `durationSec` and `outDir` are required; `fps` / `width` / `height` default to 30 / 1920 / 1080; `fractions` defaults to `REMOTION_REVIEW_FRACTIONS` (`[0.3, 0.6, 0.95]`, the same moments the `claude -p` visual review sees). Stills only, no video; work files go to a temporary directory that is removed afterwards. Returns `{ fraction, frame, path }[]`
- **Browser-safe `mulmocast/remotion/guide`** (#1607, #1606): exports only `REMOTION_COMPONENT_GUIDE`, so browser bundles (e.g. a tool definition in MulmoClaude) no longer pull in `node:fs` or `@remotion/renderer`. `mulmocast/remotion` keeps exporting it too
- **Avatar source can be an http(s) URL** (#1598): `speechParams.speakers.<name>.avatar.source` may be the URL of an AvatarScript package folder or its `avatar.json`; a path is still resolved against the script. Loaded by avatarscript, which fetches only files inside the package, follows redirects only within the same origin, and caches images in `~/.cache/avatarscript/avatars/`. The `avatarscript` optional peer is now `^0.3.2`
- **Stricter frame-count check**: a remotion beat or frame render whose duration or fps gives a non-finite frame count (NaN / Infinity) now fails with an error instead of reaching the renderer (#1603)

📦 **npm**: [`mulmocast@2.15.0`](https://www.npmjs.com/package/mulmocast/v/2.15.0), [`@mulmocast/types@2.15.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.15.0)

## [2.14.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.14.0) (2026-10-06)

- **`remotion` beat accepts a finished component** (#1600, #1599): `image: { type: "remotion", code: { kind: "path", path } | { kind: "text", text }, fps? }` renders the given TSX as is, without `claude -p` (no generation, repair or visual review), so a host's own agent can write the scene. `path` resolves from the script's directory; a failed render stops with the code's location and the error. `prompt` and `code` are mutually exclusive, and the bundled JSON schema states it too. The `prompt` → `claude -p` flow is unchanged
- **New entry `mulmocast/remotion`** (#1600): `REMOTION_COMPONENT_GUIDE` (the writing contract without `claude -p`'s reply format), `REMOTION_PACKAGES` / `REMOTION_RENDER_PACKAGES` / `REMOTION_SCENE_PACKAGES`, `missingInstalledRemotionPackages()`, `ensureRemotionPackages()`, `remotionInstallCommand()`
- **Type change**: `MulmoRemotionMedia` is now a union of the prompt shape and the code shape; narrow with `"code" in image` before reading `prompt`

📦 **npm**: [`mulmocast@2.14.0`](https://www.npmjs.com/package/mulmocast/v/2.14.0), [`@mulmocast/types@2.14.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.14.0)

## [2.13.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.13.0) (2026-10-06)

- **`remotion` beat type** (#1593): describe a scene in words (`image: { type: "remotion", prompt, fps? }`); Claude Code (`claude -p`) writes it as a Remotion component, which is cached, rendered to the beat's video (plus a final-frame still), repaired on render errors and checked once visually. `remotionParams.brief` gives every scene the same art direction. three.js, SVG paths, noise and `@remotion/effects` are available. Needs Claude Code logged in and the optional packages listed in `docs/remotion.md`. Sample: `scripts/samples/mulmocast_intro_remotion.json`
- **Talking avatars** (#1589): a speaker can carry an AvatarScript avatar that speaks its lines with lip sync over the slides (`speakers.<name>.avatar`, `avatarParams`); new `avatar` step in `audio → images → captions → avatar → movie`. `avatarscript` / `onnxruntime-node` are optional peers
- **Animated `html_tailwind` without a known duration** no longer records an `.mp4` it does not write; the studio state points at the still only (#1593)
- **Plan for text-based slide i18n** (#1473, docs only)
- **Dependency updates** (#1588, #1595) and Dependabot bumps: `undici` 7.30.0 (#1584), `ip-address` 10.7.2 (#1585), `@grpc/grpc-js` 1.14.5 (#1586), `source-map-js` 1.2.2 (#1590), `proxy-addr` 2.0.8 (#1591)

📦 **npm**: [`mulmocast@2.13.0`](https://www.npmjs.com/package/mulmocast/v/2.13.0), [`@mulmocast/types@2.13.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.13.0)

## [2.12.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.12.1) (2026-09-25)

- **Dependency updates** (#1574, #1580, #1581): `zod` ^4.6.5, `puppeteer` ^25.11.0, `@mulmocast/deck` ^2.0.2, `marked`, `yaml`, `@inquirer/*`, `@tavily/core`, plus dev tooling (`eslint`, `eslint-plugin-sonarjs`, `prettier`, `typescript-eslint`, `tsx`)
- **Bundled schema regenerated** for zod 4.6 (`assets/schemas/mulmo_script.json`, #1580)
- **Single zod / puppeteer copy**: `yarn.lock` deduplicated so `@mulmocast/deck` and `mulmocast-vision` share the root zod and puppeteer instead of nested older copies (#1581)
- **Transitive bumps (Dependabot)**: `hono` 4.13.7 (#1579), `qs` 6.16.0 (#1577), `fast-uri` 3.1.7 (#1575), `@humanfs/node` 0.16.8 (#1576)

📦 **npm**: [`mulmocast@2.12.1`](https://www.npmjs.com/package/mulmocast/v/2.12.1)

## [2.12.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.12.0) (2026-08-23)

### `mulmo html` の slide beat が、文書ではなく断片になりました

slide beat の `html()` は `generateSlideHTML` の結果 — **完全な HTML 文書** — を返しており、
`actions/html.ts` はそれを1つの `<body>` にそのまま連結していました。4 スライドの export で実測:

| | 変更前 | 変更後 |
|---|---:|---:|
| `<!DOCTYPE html>` | 4 | 0 |
| `cdn.tailwindcss.com` の読み込み | 4 | 0 |
| `tailwind.config = ` の代入 | 4 | 0 |
| `html, body { ... }` | 4 | 0 |

Tailwind CDN が beat の数だけ重複ロードされ、`tailwind.config` の代入が競合して最後の1つが勝ち、
`html, body { overflow: hidden }` がページ全体に漏れて **縦に並ぶ出力がスクロール不能** でした。

ブラウザ経路（`beat_html/slide.ts`）は既に `generateSlideFragment` を使っており、dump 経路だけが
取り残されていた形です。**PNG 経路は変わりません** — そこではスライドがページそのものだからです。

共有物はページのものになりました: `slideUtilityCss` が `<head>` に1度だけ入ります。

### 生成 HTML / CSS のエスケープ

`mulmo html` と `mulmo markdown` が属性に入れる値と、背景画像の CSS `url()` をエスケープします。

- **背景画像の `url('...')`** — 値は data URL ですが、**content-type は fetch 先のレスポンスヘッダ**
  そのもので、`base64ToDataUrl` は `data:` で始まる値を素通しするため **著者が書いた base64 も**
  data URL 全体を握れます。引用符1つで CSS 文字列から脱出できました
- **`<title>`** と **`<img src/alt/width>`** — `source: { kind: "path" }` の beat では著者のパスが
  そのまま属性に届きます

通常の出力は変わりません: 引用符なしの content-type 90 通りがバイト単位で同一、引用符付き
パラメータは**ソースは変わるが CSS が読む URL は同一**（往復性をテストで固定）。

### 同梱スキーマが 14 か月ぶりに正しくなりました

`assets/schemas/mulmo_script.json` は **8,326 バイト**、実物は **704,645 バイト**で、
`html_tailwind` / `elements` / `vision` が丸ごと欠けていました。

原因は読み手が消えていたことです。このファイルは MCP サーバー用に追加されましたが、
`src/mcp/server.ts` は 2025-06-25 に `html_prompt.json` へ切り替えており、変数名だけが
`MULMO_SCRIPT_JSON_SCHEMA` のまま残っていました。読み手が無い以上、正しさを保てるのは
チェックだけで、それが無かったので静かにずれました。

再生成し、**鮮度チェックをテストとして**入れました（新しい CI ジョブは不要 — 生成は
`z.toJSONSchema` の 1 呼び出しです）。再生成は `yarn schema:write`。

### swipe elements の root に手がかりが付きました

```html
<div data-mulmo-swipe-root style="position:relative; width:100%; height:100%; overflow:hidden;">
```

この root は親の高さの 100% を要求するので、**箱を与えない host では高さ 0 になり、
runtime も throw も無いまま静かに空になります**。class も data 属性も無かったため、host は
インライン style を部分一致で引っ掛けるしかありませんでした。`data-mulmo-chart` /
`data-mulmo-path` と同じ慣習に揃えています。**追加のみで既存の出力は不変**です。

### 開発側

`types/` が root と同じ TypeScript（6.0.3）でビルドされるようになりました。同じソースを
symlink で共有しながら別のコンパイラを使っていた状態の解消です。**生成される `.d.ts` は
バイト単位で同一**なので `@mulmocast/types` の再公開は不要です。

📦 **npm**: [`mulmocast@2.12.0`](https://www.npmjs.com/package/mulmocast/v/2.12.0)

## [2.11.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.11.0) (2026-08-23)

### plugin の引数型が、実際に読むものだけを宣言するようになりました

image plugin の 4 つの操作は `ImageProcessorParams` という 1 つの型を共有していました。
`process()` は 8 フィールドすべてを使いますが、`markdown()` と `html()` が読むのは `beat`
（と mermaid / movie / vision / slide の `context`、slide の `imageRefs`）だけ、`path()` は
`beat` / `context` / `imagePath` だけです。狭い操作が広い型の要求を相続していました。

**公開型が 2 つ増えます**（追加のみ・既存の変更なし）:

```ts
import type { BeatRenderParams, BeatPathParams } from "mulmocast";

// BeatRenderParams = Pick<ImageProcessorParams, "beat" | "context" | "imageRefs">
// BeatPathParams   = Pick<ImageProcessorParams, "beat" | "context" | "imagePath">
```

`ImageProcessorParams` 自体は変わりません。plugin テーブルと `findImagePlugin` は
export していないため、パッケージ利用者の呼び出し側に影響はありません。

**挙動は変わりません。** `mulmo images` を 8 スクリプト（markdown / textSlide / chart /
mermaid / slide / image / movie / html_tailwind / voice_over / beat を網羅）で変更前後に
流し、生成物 114 件のうち 113 件が byte 一致することを確認しています。残る 1 件は JS 駆動の
描画で、変更前のツリーを 2 回走らせても毎回変わる非決定的なものです。

### `yarn test` が 16 か月ぶりに動くようになりました

`c5e6dd6b`（2025-05-02）が `src/audio.ts` などを `src/actions/` へ移した際に `test` script が
取り残され、`ERR_MODULE_NOT_FOUND` で即死していました。CI は `ci_test` を使うため
気づかれていませんでした。あわせて、このスクリプトが TTS / 画像生成の API キーを必要とする
ことを CLAUDE.md に明記しました。

### `test/` が型検査されるようになりました

`tsconfig.json` の `include` が `src` だけだったため、テストの型は eslint しか見ていません
でした。非ブロッキングの CI job で件数を可視化したうえで、**279 件あった型エラーを 0 件まで
解消**しています。fixture がスキーマの通らない形（必須の `title` を欠いた textSlide、
16 進でない色、`MulmoStudioContext` ではないモック）を使っていた箇所を、実在しうる形に
直しました。

## [2.10.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.10.0) (2026-08-22)

### AI を使わない beat を、ブラウザだけで HTML にできるようになりました

MulmoScript の beat のうち **AI 生成を必要としない deterministic なもの** — `slide` / `markdown` /
`textSlide` / `chart` / `mermaid` / `image` / `movie` / `html_tailwind` の 8 種類 — を、
**サーバや CLI を通さずブラウザ側で直接 HTML に変換**できるようになりました。

これまでこれらの HTML は Node 側（`mulmo html`、または Puppeteer によるレンダリング）でしか
作れませんでした。プレビューするたびにファイルを書き出すか、iframe に完成済みの文書を読み込ませる
必要があったということです。

**何ができるようになるか**: Vue などでリアクティブに編集している MulmoScript を、
**その場で・iframe なしの `<div>` に・リアルタイムでプレビュー**できます。1 beat を書き換えたら
その beat だけを描き直せます。編集ツールを作るための土台です。

#### 使い方

```ts
import { beatToHtml, supportedBeatTypes } from "mulmocast/browser";

// beat ごとに fragment を作る。idPrefix は beat ごとに一意で、再描画しても同じ値にする
// （`beat-3` のように。`3` は要素 id が数字で始められないので不可）
const fragments = script.beats.map((beat, index) => beatToHtml(beat, { idPrefix: `beat-${index}` }));
```

返るのは **body だけのマークアップ**で、`<html>` も `<head>` も含みません。共有されるものは断片に
埋め込まず、**必要なものを名前で伝える**形になっています。

| フィールド     | 意味                                                           |
| -------------- | -------------------------------------------------------------- |
| `html`         | 挿入するマークアップ本体                                       |
| `requires`     | `"chart"` / `"mermaid"` — ページに**一度だけ**読み込む runtime |
| `chartPlugins` | Chart.js の追加プラグイン CDN                                  |
| `css`          | その断片に必要な CSS（スコープ済み。ホストが付ける）           |
| `mermaidTheme` | 背景に合う mermaid テーマ                                      |

ホスト側がすることは 3 つです。

```ts
// 1. requires が名指しした runtime を、ページに一度だけ読み込む
// 2. 断片を挿入する（サニタイズしてから — 後述）
container.innerHTML = fragments.map((f) => f?.html ?? "").join("");
// 3. 描画を駆動する。断片は <script> を持たないので、ホストが動かす
document.querySelectorAll<HTMLCanvasElement>("canvas[data-mulmo-chart]").forEach((canvas) => {
  const config = canvas.dataset.mulmoChart;
  const context = canvas.getContext("2d");
  if (!config || !context) return;
  new Chart(context, JSON.parse(config));
});
mermaid.init(undefined, container.querySelectorAll(".mermaid"));
```

**なぜ `<script>` を持たないのか**: `innerHTML` で挿入されたスクリプトはそもそも実行されず、
サニタイズでも消えます。そこでチャートの設定は canvas の `data-mulmo-chart` 属性に載せてあり、
これは `@mulmocast/deck` がスライドで使っているのと同じ形です。**ホストのループ 1 本でスライドと
beat の両方を描画できます。**

**サニタイズはホストの責務です。** beat はユーザーデータで、このモジュールは何もサニタイズしません
（`html_tailwind` は設計上そのまま著者のマークアップです）。挿入前にサニタイズしてください。

**ブラウザから届かないもの**: `mermaid` は `code.kind === "text"` のみ、`image` / `movie` の
`base64` ソースは media type を持たないため描画されません（いずれも `undefined` が返ります）。
Tailwind のユーティリティクラスを使う断片が多いので、スタイルはホスト側で用意してください。

契約と制限の詳細、ホストの実装例は [`docs/api.md`](https://github.com/receptron/mulmocast-cli/blob/main/docs/api.md) にあります。

対応 issue / PR: [#1526](https://github.com/receptron/mulmocast-cli/issues/1526) — [#1528](https://github.com/receptron/mulmocast-cli/pull/1528) [#1530](https://github.com/receptron/mulmocast-cli/pull/1530) [#1533](https://github.com/receptron/mulmocast-cli/pull/1533) [#1543](https://github.com/receptron/mulmocast-cli/pull/1543) [#1544](https://github.com/receptron/mulmocast-cli/pull/1544) [#1545](https://github.com/receptron/mulmocast-cli/pull/1545) [#1546](https://github.com/receptron/mulmocast-cli/pull/1546) [#1548](https://github.com/receptron/mulmocast-cli/pull/1548) [#1549](https://github.com/receptron/mulmocast-cli/pull/1549)

### あわせて、生成 HTML のセキュリティ問題を修正しました

上のブラウザ経路は生成した HTML を**動いているページに挿入**します。そこに到達する前に、既存の
HTML 生成に残っていた注入経路を塞ぎました。**この修正は `mulmo html` と PNG / PDF / 動画
レンダリングにも効きます** — ブラウザ機能を使っていない利用者にも関係します。

- **ユーザー値のエスケープ** ([#1535](https://github.com/receptron/mulmocast-cli/issues/1535), PRs [#1536](https://github.com/receptron/mulmocast-cli/pull/1536) [#1538](https://github.com/receptron/mulmocast-cli/pull/1538) [#1539](https://github.com/receptron/mulmocast-cli/pull/1539)):
  beat の `title`、`chartData`、mermaid の `code`、スクリプト由来の CSS が無エスケープで埋め込まれて
  おり、mulmoscript から周囲の要素を閉じられました。実ブラウザで確認したところ、`chartData` に
  `</script>` を含む文字列があると**注入が実行されるうえ、チャート自体も描画されていませんでした**
  （描画するスクリプトが途中で終わるため）。`renderHTMLToImage` は `--allow-file-access-from-files`
  付きで起動するので、注入されたスクリプトはローカルファイルを読めます。通常のコンテンツへの影響は
  ありません（描画結果が同一であることを実測）。
- **element id は検証で守る** ([#1540](https://github.com/receptron/mulmocast-cli/issues/1540), PR [#1541](https://github.com/receptron/mulmocast-cli/pull/1541)):
  id は HTML 属性と `<script>` 内の JavaScript 文字列の**両方**に出るため、片方をエスケープすると
  もう片方が壊れます。`[A-Za-z_][A-Za-z0-9_-]*` に限定し、外れたら明示的にエラーにしました。
  **スクリプトに対する破壊的変更**: `elements[].id` に `a'b` や `swipe el` のような値を使っていると
  parse で落ちます。どちらも従来から壊れていました（前者は生成 JavaScript の構文エラー、後者は
  何にもマッチしないセレクタ）。
- **チャートプラグインの参照** ([#1534](https://github.com/receptron/mulmocast-cli/issues/1534), PR [#1543](https://github.com/receptron/mulmocast-cli/pull/1543)):
  `chartData.type` が `constructor` などだと壊れた `<script src>` が出ていました。実在するチャート
  種別への影響はありません。

### 依存

- **[`@mulmocast/deck@2.0.0`](https://www.npmjs.com/package/@mulmocast/deck/v/2.0.0) が必要です。**
  deck 側でチャートの描画スクリプトをブロックから文書レベルに移したため、スライド断片がスクリプトを
  含まなくなりました。
- **[`@mulmocast/types@2.10.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.10.0) も同時に出します。**
  `src/types/` が変わりました:
  - `SAFE_ELEMENT_ID` を新たに export（element id の許可集合）
  - `swipeElementSchema.id` に上記の正規表現制約 — **これまで parse を通っていた id が落ちます**
  - `@mulmocast/deck` は `^2.0.0`（cli と同じ）

📦 **npm**: [`mulmocast@2.10.0`](https://www.npmjs.com/package/mulmocast/v/2.10.0)

## [2.9.2](https://github.com/receptron/mulmocast-cli/releases/tag/2.9.2) (2026-07-26)

- **Fix memory growing with the beat count** ([#1516](https://github.com/receptron/mulmocast-cli/pull/1516)): rendering consumed roughly 115MB per beat and eventually exhausted the Node heap. `fileCacheAgentFilter` returned the agent's `{ buffer }` as the node result even though the payload was already on disk and no downstream node read it, so every buffer stayed reachable for the length of the run.
- _Recorded retroactively: 2.9.2 was published without a changelog entry._

## [2.9.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.9.1) (2026-07-25)

- **Fix `voice_over` beats crashing ffmpeg before a transition** ([#1511](https://github.com/receptron/mulmocast-cli/pull/1511), fixes [#1509](https://github.com/receptron/mulmocast-cli/issues/1509)): `voice_over` beats contribute no video segment, so `createVideo` pushes `undefined` into `videoIdsForBeats`. The transition path read `videoIdsForBeats[index - 1]` directly and emitted a `[undefined_last]` pad which was never created, killing the whole render with `Error binding filtergraph inputs/outputs: Invalid argument`. Transitions now resolve against the previous _rendered_ beat: `getTransitionVideoId` walks back past `voice_over` beats (returning `null` to skip the transition instead of referencing a nonexistent pad), `addTransitionEffects` uses the same walk-back for the slidein background, the `_first`/`_last` frame requirements no longer mark `voice_over` beats and decide `_last` from the next rendered beat's transition, and `getTransitionFrameDurations` resolves its neighbors the same way so static frame lengths keep matching overlay durations.
- **Fix audio/video desync when a movie is shorter than its `voice_over` group** ([#1511](https://github.com/receptron/mulmocast-cli/pull/1511), fixes [#1510](https://github.com/receptron/mulmocast-cli/issues/1510)): the owner beat's video segment was sized from its own audio only, while the audio timeline advanced for every `voice_over` beat in its group — with a generated i2v clip the video came out short by exactly the sum of the trailing `voice_over` durations, silently. The segment now spans the whole group (`max(own duration + trailing voice_over durations, movieDuration)`), holding the shot on screen via the existing last-frame tpad while the `voice_over` lines finish. Beat timestamps also advance for `voice_over` beats, so transitions and captions after a group land in the right place. Imported movies are unchanged (their group durations already sum to `movieDuration`).
- **Move pure movie rules into the Methods layer** ([#1514](https://github.com/receptron/mulmocast-cli/pull/1514)): beat, timeline and transition rules buried in `src/actions/movie.ts` moved to the schema-specific Methods objects, so they no longer require importing the node-only ffmpeg render path — `MulmoBeatMethods` gains `isVoiceOver` (was `isVoiceOverBeat`), `getPrevRenderedBeatIndex` and `getNextRenderedBeatIndex`; `MulmoPresentationStyleMethods` gains `getNeedFirstFrame`, `getNeedLastFrame`, `getFillOption` and `getMovieVolume` (was `resolveMovieVolume`, now `(context, beat)`); `MulmoStudioContextMethods` gains `getExtraPadding`, `getBeatDuration`, `getVoiceOverGroupDuration`, `getSegmentDuration` and `isMovieBeat`. They are reachable from `mulmocast/browser`, with the browser import graph verified unchanged (no node builtins). Behavior is unchanged; tests for the moved rules move to `test/methods/` with added edge cases.
- **Dependency updates** ([#1513](https://github.com/receptron/mulmocast-cli/pull/1513), [#1504](https://github.com/receptron/mulmocast-cli/pull/1504), [#1505](https://github.com/receptron/mulmocast-cli/pull/1505), [#1506](https://github.com/receptron/mulmocast-cli/pull/1506), [#1507](https://github.com/receptron/mulmocast-cli/pull/1507), [#1508](https://github.com/receptron/mulmocast-cli/pull/1508), [#1512](https://github.com/receptron/mulmocast-cli/pull/1512)): `@google/genai` 2.12 → 2.13, `clipboardy` 5.3.1 → 5.3.2, `marked` 18.0.6 → 18.0.7, `tar` resolution 7.5.20 → 7.5.22, plus dev tooling (`eslint` 10.7 → 10.8, `prettier` 3.9.5 → 3.9.6, `typescript-eslint` 8.64 → 8.65) and transitive bumps (brace-expansion, fast-uri, hono, protobufjs, body-parser).
- `src/types/` unchanged → `@mulmocast/types` stays at 2.9.0.

📦 **npm**: [`mulmocast@2.9.1`](https://www.npmjs.com/package/mulmocast/v/2.9.1)

## [2.9.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.9.0) (2026-07-21)

- **Multi-reference `imagePrompt` media** ([#1502](https://github.com/receptron/mulmocast-cli/pull/1502)): a named image in `imageParams.images` (or beat-local `images`) can now be generated from **multiple** reference images via a new `references` array. Each entry takes exactly one of `name` (an imageRefs key) or `source` (path/url), plus an optional `label`; when any entry has a label, a preamble (`Reference image 1 shows <label>. ... Use these exact designs.`) is prepended to the prompt, so multi-character scenes no longer need hand-composed cast sheets. Label-free prompts stay byte-identical to before. Stage assignment generalizes the existing two-stage resolution (entries with `name` resolve in stage 2, source-only entries in stage 1; missing names warn and skip). Legacy `referenceImageName` / `referenceImage` remain valid and become the leading entries, with unchanged url-download cache file names. Reference counts are deterministically truncated (first N, with a warning) to per-provider/model limits via `getMaxImageReferenceImages` (gpt-image: 16, seedream-4: 10; unlisted models are not truncated).
- **`"$beatImage"` frame sentinel** ([#1502](https://github.com/receptron/mulmocast-cli/pull/1502)): `movieParams.firstFrameImageName` / `lastFrameImageName` accept the reserved name `"$beatImage"`, meaning "this beat's own generated image" — so a beat-level `imagePrompt` (+ `imageNames`) can serve as an interpolation frame. Because `imagePreprocessAgent` runs before `imageGenerator`, the preprocessor only sets `firstFrameIsBeatImage` / `lastFrameIsBeatImage` flags; a new `frameResolver` node (after `imageGenerator`/`imagePlugin`) conforms the now-existing beat image to the canvas and feeds `movieGenerator`. Non-sentinel beats pass through unchanged. Validation rejects `$beatImage` on both frames at once, beats with no image-producing field, and image types whose still derives from the movie or another beat (`movie`, `beat`, `voice_over`). The `$` prefix is now reserved (and rejected) in `imageParams.images` / beat-local `images` keys.
- **Docs & tests** ([#1502](https://github.com/receptron/mulmocast-cli/pull/1502)): `docs/image.md` and `docs/movie_reference_images.md` updated for multi-reference prompts and `$beatImage` constraints; design notes in `docs/plans/plan_multi_reference_images.md`; new unit tests for reference normalization and preamble generation, schema validation including the `$`-prefix reservation, and sentinel flagging/validation with post-generation conforming.
- **Dependency updates** ([#1501](https://github.com/receptron/mulmocast-cli/pull/1501)): `@google/genai` 2.10 → 2.12, `@modernized/fluent-ffmpeg` 1.0.1 → 1.0.2.
- `src/types/` changed (`schema.ts`, `type.ts`, `provider2agent.ts`) → `@mulmocast/types` released as 2.9.0.

📦 **npm**: [`mulmocast@2.9.0`](https://www.npmjs.com/package/mulmocast/v/2.9.0)

## [2.8.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.8.1) (2026-07-16)

- **Conform first/last frame reference images to the canvas aspect ratio** ([#1499](https://github.com/receptron/mulmocast-cli/pull/1499)): image-to-video models expect `movieParams.firstFrameImageName` / `lastFrameImageName` refs to match the video canvas, but generated refs come back at the provider's fixed sizes (e.g. gpt-image emits 1536×1024 for a landscape canvas), forcing manual ffmpeg padding outside MulmoScript. `imagePreprocessAgent` now aspect-fit pads resolved frame refs to the canvas before movie generation. New `movieParams.frameFillColor` (schema-validated hex or color name, default `black`) picks the fill color; the previous behavior is preserved for refs whose aspect already matches (pass-through) and for the implicit first frame (`imagePrompt` + `moviePrompt` without frame names). `beat.movieParams` now shallow-merges with `presentationStyle.movieParams` for frame-name resolution (matching `getMovieAgentInfo`), so setting `frameFillColor` globally and `lastFrameImageName` per beat no longer silently drops the global color. Ships with the `whiteboard_marker_animation.json` sample (whiteboard drawing animation fully in-script). ffprobe results are memoized by `(path, mtime)` and concurrent conforms dedupe via an in-flight map.
- **Dependency updates** ([#1497](https://github.com/receptron/mulmocast-cli/pull/1497), [#1498](https://github.com/receptron/mulmocast-cli/pull/1498)): runtime and dev dependencies bumped (tar, markdown, linting, TypeScript tooling, etc.); yarn.lock resynced so `tar@7.5.20` matches the `resolutions` field (fixes `yarn upgrade-interactive` failing with `Outdated lockfile`).
- `src/types/schema.ts` changed (`frameFillColor`) → `@mulmocast/types` released as 2.8.1.

📦 **npm**: [`mulmocast@2.8.1`](https://www.npmjs.com/package/mulmocast/v/2.8.1)

## [2.8.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.8.0) (2026-07-15)

- **New Replicate movie models** ([#1493](https://github.com/receptron/mulmocast-cli/pull/1493)): `prunaai/p-video` (1–20s, first + last frame conditioning, optional audio via `save_audio`, $0.02/s at 720p) and `xai/grok-imagine-video-1.5` (1–15s, first frame required, always outputs synchronized audio, $0.08/s).
- **Silent-by-default movie audio** ([#1493](https://github.com/receptron/mulmocast-cli/pull/1493)): optional-audio Replicate models (seedance-2.0 family, veo-3 family, kling-v3, pixverse-v4.5, p-video) now always receive their audio flag explicitly, defaulting to **off** — several models embed generated audio by default, which mixed unexpected music into narration-only beats. Opt in per beat with `movieParams: { "generateAudio": true }`. Scripts that relied on the provider's audio-on default will produce silent movies until they opt in.
- **Spill-over movies** ([#1493](https://github.com/receptron/mulmocast-cli/pull/1493)): an empty-text beat carrying only a `moviePrompt` whose generated movie will stay silent (new `MulmoPresentationStyleMethods.generatedMovieHasAudio`) now continues the preceding narration's spill-over group, so one narration can flow across self-animating slides. Imported movies, animated `html_tailwind` beats, and audio-carrying generations end the group as before.
- **Replicate spec refresh** ([#1493](https://github.com/receptron/mulmocast-cli/pull/1493)): seedance-1-lite durations 4–12s (was [5, 10]); wan-2.2-i2v-fast gains `last_image` and is marked first-frame-required; kling-v3-omni-video price updated to $0.28/s.
- **Regression tests & docs** ([#1495](https://github.com/receptron/mulmocast-cli/pull/1495)): 14 tests locking in the spill-over grouping semantics, `generatedMovieHasAudio` provider/model resolution, and gap-aware duration snapping; `docs/movie_reference_images.md` model matrix refreshed (wan-2.2 split, new model rows, audio behavior notes).
- `src/types/provider2agent.ts` changed → `@mulmocast/types` released as 2.8.0.

📦 **npm**: [`mulmocast@2.8.0`](https://www.npmjs.com/package/mulmocast/v/2.8.0)

## [2.7.2](https://github.com/receptron/mulmocast-cli/releases/tag/2.7.2) (2026-07-12)

- **Fix `mulmocast/browser` puppeteer bleed-through** ([#1491](https://github.com/receptron/mulmocast-cli/pull/1491)): since 2.7.0, importing `mulmocast/browser` in a Vite/Rollup renderer pulled `utils/image_plugins` → `mulmocast-vision` → `puppeteer` → `@puppeteer/browsers/debug.js` into the browser bundle, which hit `node:util.debuglog` at module load and threw `TypeError: import_browser_external_node_util$1.debuglog is not a function`. Split `MulmoBeatMethods` into a browser-safe subset (`methods/mulmo_beat.ts`, no `getPlugin`) and a Node-only extension (`methods/mulmo_beat_node.ts`, adds `getPlugin`). `methods/index.ts` now re-exports the Node version so `import { MulmoBeatMethods } from "mulmocast"` keeps `getPlugin` intact.
- No public API change for Node consumers; no `src/types/` change (so `@mulmocast/types` stays at 2.7.0).

📦 **npm**: [`mulmocast@2.7.2`](https://www.npmjs.com/package/mulmocast/v/2.7.2)

## [2.7.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.7.1) (2026-07-12)

- **Network timeout hardening** (6-part series, [#1476](https://github.com/receptron/mulmocast-cli/pull/1476)–[#1481](https://github.com/receptron/mulmocast-cli/pull/1481)): every outbound network call now has an explicit timeout, so a hung connection fails fast with a clear error instead of stalling the pipeline (or CI) indefinitely:
  - `safeFetch` timeout wrapper covering all network downloads ([#1476](https://github.com/receptron/mulmocast-cli/pull/1476))
  - explicit request timeout on the OpenAI client ([#1477](https://github.com/receptron/mulmocast-cli/pull/1477))
  - timeout for `replicate.run()` ([#1478](https://github.com/receptron/mulmocast-cli/pull/1478))
  - per-request timeout for GenAI image generation ([#1479](https://github.com/receptron/mulmocast-cli/pull/1479))
  - per-request timeout for GenAI (Gemini) TTS ([#1480](https://github.com/receptron/mulmocast-cli/pull/1480))
  - bounded GenAI video generation — request timeout + poll cap + error detail ([#1481](https://github.com/receptron/mulmocast-cli/pull/1481))
- **Lint / test quality**: added a `maxLines` ESLint rule ([#1482](https://github.com/receptron/mulmocast-cli/pull/1482)) and reduced test function length to comply, via data extraction / describe splits / fixture hoisting ([#1484](https://github.com/receptron/mulmocast-cli/pull/1484), [#1485](https://github.com/receptron/mulmocast-cli/pull/1485)).
- **Dependency updates** ([#1470](https://github.com/receptron/mulmocast-cli/pull/1470), [#1471](https://github.com/receptron/mulmocast-cli/pull/1471), [#1483](https://github.com/receptron/mulmocast-cli/pull/1483)): routine package bumps.
- No public API change; no `src/types/` change (so `@mulmocast/types` stays at 2.7.0).

📦 **npm**: [`mulmocast@2.7.1`](https://www.npmjs.com/package/mulmocast/v/2.7.1)

## [2.7.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.7.0) (2026-07-03)

- **Pre-run usage estimator** ([#1466](https://github.com/receptron/mulmocast-cli/pull/1466), closes [#1465](https://github.com/receptron/mulmocast-cli/issues/1465)): new `estimateUsage(script, options?)` walks a MulmoScript **before generating anything** and returns per-beat, per-process usage records (tokens / characters / billed seconds) with a `precision: "exact" | "estimated"` flag per metric, plus `costUSD` when pricing is known. Exact metrics were validated against real billed usage (±0%; heuristics within ±10% — see the [validation record](https://github.com/receptron/mulmocast-cli/pull/1466#issuecomment-4873194771) and `scripts/probe/probe_estimate_vs_actual.ts`). OpenAI prompts are tokenized with js-tiktoken (`o200k_base`); browser-compatible and exported from both entries.
- **Model pricing data** ([#1466](https://github.com/receptron/mulmocast-cli/pull/1466)): new `modelPricing` table + `ModelPricing` type in `src/types/provider2agent.ts` — every price records the date it was verified against the provider's official pricing page (`asOf`). Replicate movie/lipSync entries are generated from the existing `price_per_sec` data. Also exports `gptImageOutputTokens` (gpt-image size × quality output-token table) and re-exports `provider2agent` from the types index so `@mulmocast/types` consumers get the tables.
- **`--estimate` CLI flag** ([#1468](https://github.com/receptron/mulmocast-cli/pull/1468), closes [#1467](https://github.com/receptron/mulmocast-cli/issues/1467)): `mulmo audio|images|movie|pdf|translate <script> --estimate` prints what that command would consume — scoped to its pipeline via the new `processes` option / `actionEstimateProcesses` map — and exits without generating. `--json` emits raw `UsageEstimate[]`; the default table (rendered by the new `formatUsageEstimates`) marks heuristic values with `~` and ends with a total-cost line.
- **Dependency updates** ([#1464](https://github.com/receptron/mulmocast-cli/pull/1464)): routine package bumps, including syncing `yarn.lock` with the `tar` 7.5.19 resolution.
- `src/types/` changed, so `@mulmocast/types` is released as **2.7.0** alongside (new `UsageEstimate` / `EstimatedMetric` / `ModelPricing` types and pricing tables).

📦 **npm**: [`mulmocast@2.7.0`](https://www.npmjs.com/package/mulmocast/v/2.7.0) / [`@mulmocast/types@2.7.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.7.0)

## [2.6.23](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.23) (2026-06-30)

- **ElevenLabs TTS error detail** ([#1459](https://github.com/receptron/mulmocast-cli/pull/1459)): the IIFE catch-all in `tts_elevenlabs_agent` now interpolates the underlying error message instead of a generic literal — a continuation of the [#1451](https://github.com/receptron/mulmocast-cli/issues/1451) diagnostic-error sweep that landed after 2.6.22 was tagged.
- **Dependency updates** ([#1460](https://github.com/receptron/mulmocast-cli/pull/1460), [#1461](https://github.com/receptron/mulmocast-cli/pull/1461), [#1462](https://github.com/receptron/mulmocast-cli/pull/1462)): routine package bumps. `eslint-plugin-sonarjs` 4.0.3 → 4.1.0 added `no-floating-point-equality` and a stricter `assertions-in-tests`; affected tests were updated to comply (no lint rules disabled).
- No public API change; no `src/types/` change (so `@mulmocast/types` is unchanged).

📦 **npm**: [`mulmocast@2.6.23`](https://www.npmjs.com/package/mulmocast/v/2.6.23)

## [2.6.22](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.22) (2026-06-25)

- **Diagnostic-error sweep ([#1451](https://github.com/receptron/mulmocast-cli/issues/1451))**: a `mulmoclaude` end-user hit an `ffmpeg was killed with signal SIGABRT` whose only surface log line read `error="TTS Gemini Error"` — the actual ffmpeg stderr never reached the thrown error message, so triage chased the wrong subsystem. This release plugs every variant of the same masking pattern across 6 agents / handlers:
  - **TTS Gemini** ([#1452](https://github.com/receptron/mulmocast-cli/pull/1452)): split the Gemini API call and `pcmToMp3` (ffmpeg) into separate try blocks. ffmpeg failures now surface as `"Audio encoding (ffmpeg) failed: <stderr>"`; non-API-KEY Gemini failures now include the underlying message.
  - **Whisper CLI handler** ([#1453](https://github.com/receptron/mulmocast-cli/pull/1453)): split into 3 phases (ffmpeg duration / OpenAI transcribe / fs write) so each phase's failure logs the right subsystem instead of the generic `"Error transcribing audio:"`.
  - **Replicate image / lipsync / movie** ([#1454](https://github.com/receptron/mulmocast-cli/pull/1454), [#1455](https://github.com/receptron/mulmocast-cli/pull/1455), [#1456](https://github.com/receptron/mulmocast-cli/pull/1456)): catch-all throws now interpolate `error.message`, so Replicate SDK errors without `cause`, `fetch()` ETIMEDOUT/ECONNRESET, and `arrayBuffer()` resets are diagnosable from the thrown error alone. `movie_replicate` additionally separates the catch-all from the legacy fall-through to `"ERROR: generateMovie returned undefined"` (that label is now reserved for the actual undefined-result case).
  - **OpenAI image** ([#1457](https://github.com/receptron/mulmocast-cli/pull/1457)): three throw sites all emitting the identical `"Failed to generate image with OpenAI"` literal now interpolate the underlying message; `AuthenticationError` / `RateLimitError` branches left as-is (their messages are already specific).
- Net effect: previously, `error="<opaque label>"` was the dominant terminal log line for any failure outside the structured-cause guard. After this release, ffmpeg crashes, network resets, and unanticipated SDK exceptions surface their real message at the throw site.
- No behaviour change on the happy path; no public API change; no test required adjustment (no test grepped for the old literal strings).

📦 **npm**: [`mulmocast@2.6.22`](https://www.npmjs.com/package/mulmocast/v/2.6.22)

## [2.6.21](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.21) (2026-06-21)

- **Token / API usage tracking**: full umbrella ([#1415](https://github.com/receptron/mulmocast-cli/issues/1415)) landed. Per-request `UsageCollector` on `MulmoStudioContext` surfaces structured usage from every AI agent — OpenAI / Gemini image (token), Replicate image/movie/sound_effect/lipsync (predict_sec via `replicate.run()` progress callback), Veo movie_genai (ffprobed mp4 duration), 5 TTS providers (token + char + ElevenLabs `character-cost` header), translate + tools LLM (`@graphai/*` shape adapter). Opt-in CLI dump via `MULMOCAST_DUMP_USAGE=1` (stdout) or `MULMOCAST_DUMP_USAGE=/path/to/file.json`. Full reference in [`docs/api.md`](./docs/api.md).
- **`docs/api.md`** ([#1442](https://github.com/receptron/mulmocast-cli/issues/1442) / [#1447](https://github.com/receptron/mulmocast-cli/pull/1447)): first consolidated programmatic API reference (lifecycle, action / per-beat / settings / callbacks / usage tracking matrix for all 17 AI agents).
- **Dependency updates**: `undici` 7.25.0 → 7.28.0 ([#1443](https://github.com/receptron/mulmocast-cli/pull/1443)).

📦 **npm**: [`mulmocast@2.6.21`](https://www.npmjs.com/package/mulmocast/v/2.6.21) · [`@mulmocast/types@2.6.21`](https://www.npmjs.com/package/@mulmocast/types/v/2.6.21)

## [2.6.20](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.20) (2026-06-09)

- **e2e CI parallelized**: split the monolithic `e2e` job into 16 shards × `[22.x, 24.x]` matrix so each script runs on its own runner; target wall-clock ~10 min vs ~30 min before (#1404)
- **`@mulmocast/types` version aligned**: 2.6.18 → 2.6.20 to match `mulmocast` (catches up types changes since `@mulmocast/types@2.4.0`)
- **Dependency updates**: `graphai` ^2.0.17 → ^2.0.18

📦 **npm**: [`mulmocast@2.6.20`](https://www.npmjs.com/package/mulmocast/v/2.6.20) · [`@mulmocast/types@2.6.20`](https://www.npmjs.com/package/@mulmocast/types/v/2.6.20)

## [2.6.19](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.19) (2026-06-06)

- **`getResolvedSlideTheme` method**: new `MulmoPresentationStyleMethods.getResolvedSlideTheme` exposes the merged slide theme (script + presentation style + defaults) so callers can read the effective theme without re-deriving it (#1402)
- **Dependency updates**: `@mulmocast/deck` ^0.7.0 → ^1.1.0 (adds `slide.intro` / `slide.staggerMs` CSS entrance animations), dependabot `hono` 4.12.18 → 4.12.23 (#1401, #1403)

📦 **npm**: [`mulmocast@2.6.19`](https://www.npmjs.com/package/mulmocast/v/2.6.19)

## [2.6.17](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.17) (2026-05-30)

- **`src/slide/` extracted to [`@mulmocast/deck`](https://www.npmjs.com/package/@mulmocast/deck)**: slide DSL module is now a standalone MIT-licensed npm package (receptron/mulmocast-deck). `mulmocast` and `@mulmocast/types` consume it via dependency
- **GitHub Actions hygiene**: bump `actions/cache` v4 → v5, `actions/upload-artifact` v6 → v7
- **Dependency updates**: routine updates incl. `@google/genai` 2.7, `puppeteer` 25.1, `mulmocast-vision` 1.0.10, dependabot `qs` 6.15.2

📦 **npm**: [`mulmocast@2.6.17`](https://www.npmjs.com/package/mulmocast/v/2.6.17)

## [2.6.16](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.16) (2026-05-21)

- **`mulmocast viewer` command**: generate a zero-dependency, single-file HTML slideshow openable via `file://` (slide images embedded as base64 data URIs). Keyboard nav, click-to-advance, fullscreen, slide counter. Prefers `htmlImageFile` over `imageFile` to match pdf/movie output (#1385, #1386)
- **Dependency updates**: graphai 2.0.17, puppeteer 25, `@modernized/fluent-ffmpeg` 1.0, `@google/genai` 2.4, dependabot bumps (ws, brace-expansion)

📦 **npm**: [`mulmocast@2.6.16`](https://www.npmjs.com/package/mulmocast/v/2.6.16)

## [2.6.15](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.15) (2026-05-18)

- **Puppeteer 25**: upgraded to `puppeteer ^25.0.3`. The earlier Chrome-version mismatch (puppeteer 25 vs `mulmocast-vision@1.0.9`'s puppeteer-core 24) is resolved by `mulmocast-vision@1.0.10`, which supports puppeteer 25 — both now dedupe to a single puppeteer-core 25 / Chrome version
- **Type-safe puppeteer imports**: switched to the named `import { type Page }` export required by puppeteer 25
- **Dependency updates**: Routine package updates (PRs #1379, #1380)

📦 **npm**: [`mulmocast@2.6.15`](https://www.npmjs.com/package/mulmocast/v/2.6.15)

## [2.6.14](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.14) (2026-05-12)

- **Fix `html_render.ts` for puppeteer's stricter waitUntil types**: `page.setContent()` no longer accepts `"networkidle0"` in puppeteer's updated types. Route HTML needing network-idle through the `page.goto` path so external image loads are still waited for properly
- **Dependency updates**: Routine package updates (PRs #1375, #1376, #1377)

📦 **npm**: [`mulmocast@2.6.14`](https://www.npmjs.com/package/mulmocast/v/2.6.14)

## [2.6.13](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.13) (2026-05-11)

- **`setMulmoErrorFormatter` injection point**: Host apps can now register a formatter that turns the schema validation error into a readable summary before `initializeContextFromFiles` logs it (default behavior unchanged when no formatter is registered or the formatter returns `null`)

📦 **npm**: [`mulmocast@2.6.13`](https://www.npmjs.com/package/mulmocast/v/2.6.13)

## [2.6.12](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.12) (2026-05-11)

- **fluent-ffmpeg → @modernized/fluent-ffmpeg**: Migrated to a TypeScript-native fork with bundled type definitions. Verified e2e across 7 movie scenarios (BGM trim, audio mixing, ducking, animation, movie embed, voice over, spillover)
- **Remove deprecated Imagen 3 / 4**: Reject `imagen-3.0-*` / `imagen-4.0-*` upfront with migration hint; consolidate Vertex AI global-only image model list in `provider2agent.ts`
- **@google/genai 1.50.1 → 2.0.1**: Major bump; breaking changes limited to Interactions API (our usage unaffected)
- **@tavily/core 0.5.14 → 0.7.3**: Additive changes only
- **Dependency updates**: Routine package updates

📦 **npm**: [`mulmocast@2.6.12`](https://www.npmjs.com/package/mulmocast/v/2.6.12)

## [2.6.11](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.11) (2026-05-08)

- **Remove deprecated DALL-E models**: Reject `dall-e-2` / `dall-e-3` upfront in OpenAI image agent with a clear deprecation hint pointing to `gpt-image-1` / `gpt-image-2`
- **Dependency updates**: Routine package updates

📦 **npm**: [`mulmocast@2.6.11`](https://www.npmjs.com/package/mulmocast/v/2.6.11)

## [2.6.10](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.10) (2026-04-30)

- **Replicate image models**: Added Flux 2 Pro/Dev, Flux 1.1 Pro/Pro Ultra, Flux Pro/Dev/Schnell, Ideogram v3 (turbo/balanced/quality), Recraft v3, Stable Diffusion 3.5 Large, Luma Photon. Generalized agent output handling
- **Replicate movie models**: Added `alibaba/happyhorse-1.0`, `minimax/hailuo-2.3`, `minimax/hailuo-2.3-fast`, `pixverse/pixverse-v5` with `start_image_required` flag for i2v-only models
- **Vertex AI usability**: Clearer auth error message and `gemini-3-pro-image-preview` region warn
- **Docs**: Added Gemini API vs Vertex AI section and links in `docs/README.md`

📦 **npm**: [`mulmocast@2.6.10`](https://www.npmjs.com/package/mulmocast/v/2.6.10)

## [2.6.9](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.9) (2026-04-28)

- **`gpt-image-2` support**: Added OpenAI `gpt-image-2` to image providers
- **`tts_google_agent` error surfacing**: Surface gRPC `.details` in thrown errors with proper `ServiceError` type and timeout handling
- **Docs**: Split Veo Replicate model table to show `lastFrame` parameter accurately
- **Dependency updates**: Routine package updates

📦 **npm**: [`mulmocast@2.6.9`](https://www.npmjs.com/package/mulmocast/v/2.6.9)

## [2.6.8](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.8) (2026-04-20)

- **Generate audio for video models**: `generateAudio` support for video generation models (Veo, Seedance 2.0, Pixverse v4.5). Modeled as a discriminated union so audio capability is explicit per model
- **Seedance 2.0 models**: Added Seedance 2.0 model configuration and test scenarios
- **Dependency updates**: yarn upgrade (patch/minor) plus dependabot bumps (`protobufjs`, `hono`, `basic-ftp`)

📦 **npm**: [`mulmocast@2.6.8`](https://www.npmjs.com/package/mulmocast/v/2.6.8)

## [2.6.7](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.7) (2026-04-13)

- **Configurable concurrency**: `concurrency` parameter for `imageParams`, `movieParams`, and `audioParams` to prevent rate limit errors (e.g., Veo 3 multi-beat generation)
- **Default background color**: Added default background for slides/charts
- **Refactor**: Unified graph option creation (`imageGraphOption` / `audioGraphOption`), extracted `createGraphOption` helper
- **Package updates**: Multiple dependency updates

📦 **npm**: [`mulmocast@2.6.7`](https://www.npmjs.com/package/mulmocast/v/2.6.7)

## [2.6.6](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.6) (2026-04-03)

- **Audio mixing controls**: `movieVolume`, `ttsVolume`, `ducking` parameters for controlling movie audio / TTS narration balance. Auto-reduce movie audio during narration with ducking
- **Replicate new models**: Grok Imagine Video/R2V, RunwayML Gen 4.5, Kling v3 Omni/Video, Veo 3.1/3.1-fast on Replicate
- **Veo 3.1 Lite**: `google/veo-3.1-lite` support (Replicate $0.05/sec, GenAI `veo-3.1-lite-generate-preview`). Supports lastFrame interpolation
- **Replicate reference images**: `reference_images` parameter support for Veo 3.1, Grok Imagine R2V, Kling v3 on Replicate
- **Duration spec fixes**: Corrected Veo 2.0 (removed 7s) and Veo 3.0 (8s only). Added `supportsDuration` capability
- **Fix**: Avoid slow-regex patterns in html_tailwind path handling
- **Circular dependency fix**: Extracted `graphOption` to break images.ts ↔ image_references.ts cycle
- **ESLint no-cycle**: Added `eslint-plugin-import` with `import/no-cycle` rule
- **Three.js samples**: Three.js animation samples with relative modelUrl resolution

📦 **npm**: [`mulmocast@2.6.6`](https://www.npmjs.com/package/mulmocast/v/2.6.6)

## [2.6.5](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.5) (2026-03-22)

- **imagePrompt reference images**: `referenceImageName` (reference another imageRefs key) and `referenceImage` (direct source) for image-to-image generation in `imageParams.images`

📦 **npm**: [`mulmocast@2.6.5`](https://www.npmjs.com/package/mulmocast/v/2.6.5)

## [2.6.4](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.4) (2026-03-20)

- **Chart.js plugins**: Sankey (`chartjs-chart-sankey`) and Treemap (`chartjs-chart-treemap`) auto-loaded by chart type
- **Waterfall slide layout**: Dedicated Slide DSL layout for profit bridge / YoY change analysis
- **Chart backgroundImage/style**: `backgroundImage` and `style` fields added to chart plugin
- **Mermaid image/movie refs**: `image:name` and `movie:name` references in mermaid backgrounds
- **Movie reference images**: `firstFrameImageName`, `lastFrameImageName`, and `referenceImages` for Veo 3.1 and Replicate models
- **Model capabilities**: `provider2agent.ts` defines per-model feature support with warnings for unsupported/exclusive options

📦 **npm**: [`mulmocast@2.6.4`](https://www.npmjs.com/package/mulmocast/v/2.6.4)

## [2.6.3](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.3) (2026-03-17)

- **Animated PDF final frame**: Animated `html_tailwind` beats now render a high-quality static image of the final frame directly from HTML for PDF/thumbnail use, fixing missing content in PDF output
- **Beat-level local media references**: `beat.images` for defining image/movie references scoped to individual beats

📦 **npm**: [`mulmocast@2.6.3`](https://www.npmjs.com/package/mulmocast/v/2.6.3)

## [2.6.2](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.2) (2026-03-16)

- **Fix**: Beats with `moviePrompt` and empty `text` no longer cause the previous beat's video to be cut short (#1295)

📦 **npm**: [`mulmocast@2.6.2`](https://www.npmjs.com/package/mulmocast/v/2.6.2)

## [2.6.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.1) (2026-03-16)

- **Movie media references**: `movie` type in `imageParams.images` for video file references with `movie:name` resolution in html_tailwind and markdown plugins
- **Video rendering in Puppeteer**: `<video>` elements now work in HTML rendering — video load waiting, frame-sync seeking, and screencast playback
- **Markdown image refs**: `image:name` references now supported in the markdown plugin

📦 **npm**: [`mulmocast@2.6.1`](https://www.npmjs.com/package/mulmocast/v/2.6.1)

## [2.6.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.6.0) (2026-03-15)

- **Swipe-style Declarative Animation Elements**: html_tailwind beatに`elements`配列を追加。Swipe言語仕様にインスパイアされた宣言的JSONでアニメーションを定義可能。7種のループアニメーション（wiggle, vibrate, bounce, pulse, blink, spin, shift）とトランジションアニメーションをサポート

📦 **npm**: [`mulmocast@2.6.0`](https://www.npmjs.com/package/mulmocast/v/2.6.0)

## [2.5.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.5.0) (2026-03-15)

- **Animation Runtime Extraction**: Extracted animation runtime JS from HTML template into separate, testable files (`animation_runtime.js`, `data_attribute_registration.js`, `auto_render.js`)
- **Data-Attribute Declarative Animations**: New `[data-animation]` HTML attributes for declaring animations without writing script code
- **Cover Pan/Zoom**: New `coverPan()` and `coverZoom()` animation helpers for Ken Burns-style photo effects
- **Per-Image canvasSize**: `imagePrompt` reference images now support optional `canvasSize` for per-image aspect ratio override
- **Browser JS Quality**: ESLint, Prettier, and CI syntax checks for `assets/html/js/` files; var→const/let modernization

📦 **npm**: [`mulmocast@2.5.0`](https://www.npmjs.com/package/mulmocast/v/2.5.0)

## [2.4.9](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.9) (2026-03-12)

- **CDP Screencast for animations**: Use Chrome DevTools Protocol screencast for html_tailwind animation recording, with toggle to switch between frame-by-frame and CDP screencast modes

📦 **npm**: [`mulmocast@2.4.9`](https://www.npmjs.com/package/mulmocast/v/2.4.9)

## [2.4.8](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.8) (2026-03-07)

- **image: URL scheme**: Added `image:` URL scheme to reference `imageParams.images` in html_tailwind beats (e.g., `src="image:logo"`)
- **Caption HTML tag stripping**: Fixed caption timing calculation to properly strip HTML tags from text length estimation

📦 **npm**: [`mulmocast@2.4.8`](https://www.npmjs.com/package/mulmocast/v/2.4.8)

## [2.4.7](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.7) (2026-03-05)

- **Caption bottomOffset**: Added `bottomOffset` option to `captionParams` to position captions higher (e.g., 20% from bottom) to avoid overlapping with YouTube player controls

📦 **npm**: [`mulmocast@2.4.7`](https://www.npmjs.com/package/mulmocast/v/2.4.7)

## [2.4.6](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.6) (2026-03-02)

- **Relative image paths in html_tailwind**: Relative `src` paths in html_tailwind beats are now automatically resolved to `file://` absolute paths based on the script file's directory, making scripts portable across environments

📦 **npm**: [`mulmocast@2.4.6`](https://www.npmjs.com/package/mulmocast/v/2.4.6)

## [2.4.5](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.5) (2026-03-02)

- **Gemini 3.1 Flash Image**: Added `gemini-3.1-flash-image-preview` model support for Google image generation

📦 **npm**: [`mulmocast@2.4.5`](https://www.npmjs.com/package/mulmocast/v/2.4.5)

## [2.4.4](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.4) (2026-03-02)

- **Gemini 3.1 Pro**: Updated Gemini LLM model from `gemini-3-pro-preview` to `gemini-3.1-pro-preview`
- **Learning skills**: Added 4 sample Claude Code skills for educational content (vocab-chat, vocab-lesson, conversation-chat, stroke-order)
- **Changelog**: Added `CHANGELOG.md`, `CHANGELOG-1.x.md`, `CHANGELOG-0.x.md` covering all releases

📦 **npm**: [`mulmocast@2.4.4`](https://www.npmjs.com/package/mulmocast/v/2.4.4)

## [2.4.3](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.3) (2026-03-01)

- **Video-Audio Drift Fix**: Fixed cumulative audio-video desync caused by FFmpeg's `trim=duration` rounding up to frame boundaries (~0.03s per beat). Now uses frame-exact trimming with cumulative frame tracking (Bresenham-style) for precise synchronization.

📦 **npm**: [`mulmocast@2.4.3`](https://www.npmjs.com/package/mulmocast/v/2.4.3)

## [2.4.2](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.2) (2026-02-28)

- **3D CSS Rotation**: `rotateX`, `rotateY`, `rotateZ` properties now supported in MulmoAnimation DSL — enables perspective-based 3D effects like card flips and cinematic title reveals
- **`end: 'auto'`**: New option for `animate`, `typewriter`, `counter`, `codeReveal` — automatically uses the beat's total duration, ideal for full-beat scrolling animations
- **New animation samples**: 3D card flip, cinematic title reveal, split reveal demos + 5 mulmocast_* sample scripts

**Samples**: [`scripts/samples/mulmocast_starwars_en.json`](https://github.com/receptron/mulmocast-cli/blob/main/scripts/samples/mulmocast_starwars_en.json)

📦 **npm**: [`mulmocast@2.4.2`](https://www.npmjs.com/package/mulmocast/v/2.4.2)

## [2.4.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.1) (2026-02-27)

- **Fix: Animated PDF output**: Animated `html_tailwind` beats now correctly show the completed animation state in PDF output instead of blank pages

📦 **npm**: [`mulmocast@2.4.1`](https://www.npmjs.com/package/mulmocast/v/2.4.1)

## [2.4.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.4.0) (2026-02-27)

- **MulmoAnimation DSL Enhancement**: Added `codeReveal` (line-by-line code reveal), `blink` (periodic show/hide toggle), and auto-render support — no more boilerplate `render()` functions needed
- **HTML Animation Script Field**: Separated `script` from `html` in `html_tailwind` beats for cleaner code organization
- **Frame-Based Animation**: Full Puppeteer + FFmpeg frame-based animation pipeline for `html_tailwind` beats with deterministic rendering
- **Story Skill Improvements**: Added BGM auto-selection, orientation (landscape/portrait) support, and `--grouped` output flag
- **Portrait Video Support**: Updated portrait size to 1080x1920 for YouTube Shorts
- **TypeScript 6.0.0-beta**: Upgraded TypeScript compiler

**Sample**: [`scripts/test/test_html_animation.json`](https://github.com/receptron/mulmocast-cli/blob/main/scripts/test/test_html_animation.json)

📦 **npm**: [`mulmocast@2.4.0`](https://www.npmjs.com/package/mulmocast/v/2.4.0) | [`@mulmocast/types@2.4.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.4.0)

## [2.3.2](https://github.com/receptron/mulmocast-cli/releases/tag/2.3.2) (2026-02-25)

- **Config path resolution fix**: `kind: "path"` entries in `mulmo.config.json` are now resolved relative to the **script file directory**, consistent with all other path resolution in MulmoScript
- **README updated**: All CLI help output refreshed to match current implementation (new options, templates, languages)
- **BGM in config sample**: `mulmo.config.json.sample` now includes BGM default (story001.mp3)

📦 **npm**: [`mulmocast@2.3.2`](https://www.npmjs.com/package/mulmocast/v/2.3.2)

## [2.3.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.3.1) (2026-02-25)

- **`--grouped` option**: New `-g` / `--grouped` flag outputs all generated files (audio, images, video, studio JSON) under `output/<basename>/` directory instead of scattering across `output/`
- **Audio path refactoring**: Extracted `formatAudioFileName` and `getGroupedAudioFilePath` utilities to deduplicate lang suffix logic

📦 **npm**: [`mulmocast@2.3.1`](https://www.npmjs.com/package/mulmocast/v/2.3.1)

## [2.3.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.3.0) (2026-02-25)

- **mulmo.config.json override**: Added `override` key to `mulmo.config.json` that takes priority over script values, enabling enterprise-wide branding and TTS provider enforcement. Also added `mulmo tool info merged` command to preview the merged result.
- **Slide default theme**: Slides now fallback to `corporate` theme when no theme is specified, instead of throwing an error.

**Sample config**: [`mulmo.config.json.sample`](https://github.com/receptron/mulmocast-cli/blob/main/mulmo.config.json.sample)

📦 **npm**: [`mulmocast@2.3.0`](https://www.npmjs.com/package/mulmocast/v/2.3.0)

## [2.2.6](https://github.com/receptron/mulmocast-cli/releases/tag/2.2.6) (2026-02-23)

- **Slide Branding**: Global logo and background image settings applied to all slides automatically, like a slide master. Per-beat disable (`branding: null`) and override supported
- **bgOpacity**: Added `bgOpacity` option to control slide background color opacity, enabling transparent background images

📦 **npm**: [`mulmocast@2.2.6`](https://www.npmjs.com/package/mulmocast/v/2.2.6)
📦 **npm**: [`@mulmocast/types@2.3.0`](https://www.npmjs.com/package/@mulmocast/types/v/2.3.0)

## [2.2.5](https://github.com/receptron/mulmocast-cli/releases/tag/2.2.5) (2026-02-23)

- **`tool info themes`**: Retrieve slide theme information (theme name, colors, fonts) from CLI (`mulmo tool info themes`)

📦 **npm**: [`mulmocast@2.2.5`](https://www.npmjs.com/package/mulmocast/v/2.2.5)

## [2.2.4](https://github.com/receptron/mulmocast-cli/releases/tag/2.2.4) (2026-02-22)

- **`mulmocast` CLI alias**: `npx mulmocast@latest movie ...` now works directly (added `mulmocast` as bin alias alongside existing `mulmo`)

📦 **npm**: [`mulmocast@2.2.4`](https://www.npmjs.com/package/mulmocast/v/2.2.4)

## [2.2.3](https://github.com/receptron/mulmocast-cli/releases/tag/2.2.3) (2026-02-22)

- **Table Content Block**: Embed tables inside any layout (split, columns, comparison, etc.) as inline content blocks
- **Slide DSL Rich Content Extensions**: Enhanced content block system with shared schemas, improved section rendering
- **Story Skill Improvements**: Simplified movie generation workflow (`yarn movie` handles everything)

📦 **npm**: [`mulmocast@2.2.3`](https://www.npmjs.com/package/mulmocast/v/2.2.3)

## [2.2.2](https://github.com/receptron/mulmocast-cli/releases/tag/2.2.2) (2026-02-20)

- **Card layout vertical spacing fix**: Removed `justify-center` from comparison/columns card layouts to flow content naturally from top, with footer pinned to bottom via `mt-auto`
- **Card height optimization**: Changed `items-stretch` to `items-start` so cards size to their content instead of stretching to fill available space
- **Slide layout improvements**: Improved vertical centering and spacing across slide layouts
- **Story skill**: Added `/story` skill for structured multi-phase MulmoScript creation
- **Slide reference**: Added reference field to slide media for beat-level citations
- **Slide chart & mermaid**: Added chart and mermaid content block types to slide DSL
- **TTS speed option**: Added TTS speed configuration support

📦 **npm**: [`mulmocast@2.2.2`](https://www.npmjs.com/package/mulmocast/v/2.2.2)

## [2.2.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.2.1) (2026-02-19)

- Add missing assets to npm package: `assets/schemas/`, `assets/slide_themes/`, `assets/styles/`
- Export `slideThemes` and `slideStyles` as compiled data via `mulmocast/data`
- Add `./tools/complete_script` to exports map

📦 **npm**: [`mulmocast@2.2.1`](https://www.npmjs.com/package/mulmocast/v/2.2.1)

## [2.2.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.2.0) (2026-02-19)

- **Slide imageRef Content Block**: New `imageRef` content block type that references images from `imageRefs` in MulmoScript, enabling reusable image assets across slide layouts
- **Chart Content Block**: Embed Chart.js charts (bar, pie, line, etc.) directly inside slide content blocks with conditional CDN loading
- **Mermaid Content Block**: Embed Mermaid diagrams (flowcharts, sequence diagrams, etc.) inside slide content blocks with automatic dark/light theme detection

**Sample**: [`test_slide_chart_mermaid.json`](https://github.com/receptron/mulmocast-cli/blob/main/scripts/test/test_slide_chart_mermaid.json) | [`test_slide_image_ref.json`](https://github.com/receptron/mulmocast-cli/blob/main/scripts/test/test_slide_image_ref.json)

📦 **npm**: [`mulmocast@2.2.0`](https://www.npmjs.com/package/mulmocast/v/2.2.0)

## [2.1.40](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.40) (2026-02-18)

- **Slide Image Plugin**: New `type: "slide"` image plugin for structured JSON slide rendering with 11 layouts, 7 content block types, 13-color theme system, and 6 preset themes
- **ElevenLabs eleven_v3 Model Support**: Added support for the new ElevenLabs eleven_v3 TTS model
- **Documentation**: Comprehensive slide plugin documentation across README, image docs, feature docs, and plugin architecture docs

📦 **npm**: [`mulmocast@2.1.40`](https://www.npmjs.com/package/mulmocast/v/2.1.40) / [`@mulmocast/types@2.1.40`](https://www.npmjs.com/package/@mulmocast/types/v/2.1.40)

## [2.1.39](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.39) (2026-02-16)

- **ElevenLabs eleven_v3 Model Support**: Added support for the new ElevenLabs eleven_v3 TTS model

📦 **npm**: [`mulmocast@2.1.39`](https://www.npmjs.com/package/mulmocast/v/2.1.39)

## [2.1.38](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.38) (2026-02-13)

- **Beat ID in viewer bundle**: Include beat `id` in `MulmoViewerBeat` schema and bundle output for easier beat identification in viewer apps
- **Session state safety**: Improved `setBeatSessionState` with `Object.hasOwn` guard to prevent accessing undefined session types

📦 **npm**: [`mulmocast@2.1.38`](https://www.npmjs.com/package/mulmocast/v/2.1.38)

## [2.1.37](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.37) (2026-02-12)

- **Viewer types refactored**: Separated `MulmoViewerBeat`/`MulmoViewerData` into dedicated `viewer.ts` with Zod schema validation
- **Cross-platform CI**: Added Windows and macOS CI runners alongside existing Ubuntu

📦 **npm**: [`mulmocast@2.1.37`](https://www.npmjs.com/package/mulmocast/v/2.1.37)

## [2.1.36](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.36) (2026-02-12)

- **Align viewer types**: Add `importance`, `bgmFile`, `lang` fields and fix `audioSources` type in `MulmoViewerData`/`MulmoViewerBeat` to match mulmocast-viewer

📦 **npm**: [`mulmocast@2.1.36`](https://www.npmjs.com/package/mulmocast/v/2.1.36)

## [2.1.35](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.35) (2026-02-04)

- **CLI export fix**: Separate `cliMain` function to prevent auto-execution when imported as library

📦 **npm**: [`mulmocast@2.1.35`](https://www.npmjs.com/package/mulmocast/v/2.1.35)

## [2.1.34](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.34) (2026-02-04)

- **CLI export fix**: Separate `cliMain` function to prevent auto-execution when imported as library

📦 **npm**: [`mulmocast@2.1.34`](https://www.npmjs.com/package/mulmocast/v/2.1.34)

## [2.1.33](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.33) (2026-02-04)

- **cliMain export**: CLI main function is now exported for programmatic usage (e.g., `mulmocast-easy`)

📦 **npm**: [`mulmocast@2.1.33`](https://www.npmjs.com/package/mulmocast/v/2.1.33)

## [2.1.32](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.32) (2026-02-04)

- **Mermaid Background Image Support**: Added `backgroundImage` and `style` properties to mermaid type for beautiful diagram slides
- **Timeout Fix**: Fixed timeout issue when markdown contains mermaid code block with backgroundImage

📦 **npm**: [`mulmocast@2.1.32`](https://www.npmjs.com/package/mulmocast/v/2.1.32)

## [2.1.31](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.31) (2026-02-03)

- **Background Image Support**: Added `backgroundImage` property to markdown and textSlide for stunning visual backgrounds with opacity control

📦 **npm**: [`mulmocast@2.1.31`](https://www.npmjs.com/package/mulmocast/v/2.1.31)

## [2.1.30](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.30) (2026-02-01)

- **TextSlide Style Support**: Added `style` property to textSlide for customizable slide designs
- **Mermaid in Markdown**: Support mermaid code blocks directly in markdown content
- **External Image Detection**: Improved rendering reliability with automatic external image detection

📦 **npm**: [`mulmocast@2.1.30`](https://www.npmjs.com/package/mulmocast/v/2.1.30)

## [2.1.29](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.29) (2026-01-30)

- **100 Markdown Slide Styles**: Added 100 pre-designed markdown slide styles for beautiful presentations
- **Tool Info Command**: New `mulmo tool info` command to discover available voices, styles, templates, and more

📦 **npm**: [`mulmocast@2.1.29`](https://www.npmjs.com/package/mulmocast/v/2.1.29)

## [2.1.28](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.28) (2026-01-30)

- **Chart.js Rendering Fix**: Added proper rendering detection for Chart.js, ensuring charts are fully rendered before screenshot
- **Background Fill Fix**: Fixed background not filling viewport in screenshot rendering
- **Animation Disabled**: Disabled Chart.js animations for reliable static chart rendering

📦 **npm**: [`mulmocast@2.1.28`](https://www.npmjs.com/package/mulmocast/v/2.1.28)

## [2.1.27](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.27) (2026-01-29)

- **Puppeteer optimization**: Reuse browser instance for HTML-to-image rendering to reduce Chrome launches

📦 **npm**: [`mulmocast@2.1.27`](https://www.npmjs.com/package/mulmocast/v/2.1.27)

## [2.1.26](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.26) (2026-01-29)

- **Tool complete style option**: Added style option to `tool complete` command

📦 **npm**: [`mulmocast@2.1.26`](https://www.npmjs.com/package/mulmocast/v/2.1.26)

## [2.1.25](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.25) (2026-01-29)

- **Tool Complete Command**: New `mulmo tool complete` command for automated MulmoScript completion
- **Azure OpenAI for Scripting**: Extended Azure OpenAI support to scripting tools
- **Caption Params Fix**: Fixed caption parameters merge behavior

📦 **npm**: [`mulmocast@2.1.25`](https://www.npmjs.com/package/mulmocast/v/2.1.25)

## [2.1.24](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.24) (2026-01-28)

- **Gemini 3 Models Support**: Added support for the latest Gemini 3 models
- **Imagen 4 GA**: Updated to GA versions of Imagen 4 models
- **Vertex AI Integration**: Added Vertex AI support for Google image and movie agents

📦 **npm**: [`mulmocast@2.1.24`](https://www.npmjs.com/package/mulmocast/v/2.1.24)

## [2.1.23](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.23) (2026-01-28)

- **Azure OpenAI Support**: Added Azure OpenAI support for image generation and translation

📦 **npm**: [`mulmocast@2.1.23`](https://www.npmjs.com/package/mulmocast/v/2.1.23)

## [2.1.22](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.22) (2026-01-26)

- **Maintenance release**: Package updates

📦 **npm**: [`mulmocast@2.1.22`](https://www.npmjs.com/package/mulmocast/v/2.1.22)

## [2.1.21](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.21) (2026-01-26)

- **Caption splitting**: Split captions by sentence delimiters for better readability
- **Transition refactor**: Refactored transition duration calculation with unit tests

📦 **npm**: [`mulmocast@2.1.21`](https://www.npmjs.com/package/mulmocast/v/2.1.21)

## [2.1.20](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.20) (2026-01-26)

- **Remove nijivoice**: Removed nijivoice TTS provider

📦 **npm**: [`mulmocast@2.1.20`](https://www.npmjs.com/package/mulmocast/v/2.1.20)

## [2.1.19](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.19) (2026-01-25)

- **Transition fix**: Fixed transition static frame duration to prevent end-credit freeze
- **ESLint cleanup**: Resolved ESLint warnings

📦 **npm**: [`mulmocast@2.1.19`](https://www.npmjs.com/package/mulmocast/v/2.1.19)

## [2.1.18](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.18) (2026-01-23)

- **Model deprecation notice**: Added deprecation announcements for upcoming model shutdowns

📦 **npm**: [`mulmocast@2.1.18`](https://www.npmjs.com/package/mulmocast/v/2.1.18)

## [2.1.17](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.17) (2026-01-17)

- **Gemini TTS**: Support Gemini TTS models in Google Cloud TTS agent

📦 **npm**: [`mulmocast@2.1.17`](https://www.npmjs.com/package/mulmocast/v/2.1.17)

## [2.1.16](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.16) (2026-01-07)

- **OpenAI TTS speed**: Added speed parameter support to OpenAI TTS agent
- **Claude model update**: Updated to Claude Sonnet 4.5
- **Bundle skip-zip**: Added skip zip option to bundle command

📦 **npm**: [`mulmocast@2.1.16`](https://www.npmjs.com/package/mulmocast/v/2.1.16)

## [2.1.15](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.15) (2025-12-25)

- **Portrait image**: Added portrait credit image support

📦 **npm**: [`mulmocast@2.1.15`](https://www.npmjs.com/package/mulmocast/v/2.1.15)

## [2.1.14](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.14) (2025-12-24)

- **Bundle BGM fix**: Fixed BGM handling in bundle command

📦 **npm**: [`mulmocast@2.1.14`](https://www.npmjs.com/package/mulmocast/v/2.1.14)

## [2.1.13](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.13) (2025-12-23)

- **Template update**: Updated presentation templates

📦 **npm**: [`mulmocast@2.1.13`](https://www.npmjs.com/package/mulmocast/v/2.1.13)

## [2.1.12](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.12) (2025-12-23)

- **Aspect ratio refactor**: Improved aspect ratio handling, including NanoBanana support

📦 **npm**: [`mulmocast@2.1.12`](https://www.npmjs.com/package/mulmocast/v/2.1.12)

## [2.1.11](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.11) (2025-12-22)

- **View JSON title**: Added title to mulmo view JSON output

📦 **npm**: [`mulmocast@2.1.11`](https://www.npmjs.com/package/mulmocast/v/2.1.11)

## [2.1.10](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.10) (2025-12-22)

- **Gemini TTS instruction**: Added instruction support for Gemini TTS

📦 **npm**: [`mulmocast@2.1.10`](https://www.npmjs.com/package/mulmocast/v/2.1.10)

## [2.1.9](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.9) (2025-12-21)

- **Bundle audio fix**: Fixed audio handling in bundle command

📦 **npm**: [`mulmocast@2.1.9`](https://www.npmjs.com/package/mulmocast/v/2.1.9)

## [2.1.8](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.8) (2025-12-17)

- **ElevenLabs TTS tuning**: Added stability and similarity_boost support for ElevenLabs TTS
- **GPT Image 1.5**: Added support for gpt-image-1.5 model

📦 **npm**: [`mulmocast@2.1.8`](https://www.npmjs.com/package/mulmocast/v/2.1.8)

## [2.1.7](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.7) (2025-12-12)

- **Kotodama cache fix**: Fixed caching for Kotodama TTS

📦 **npm**: [`mulmocast@2.1.7`](https://www.npmjs.com/package/mulmocast/v/2.1.7)

## [2.1.6](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.6) (2025-12-11)

- **Gemini voice**: Added Gemini voice support
- **Voice limit error**: Improved error handling for voice_limit_reached

📦 **npm**: [`mulmocast@2.1.6`](https://www.npmjs.com/package/mulmocast/v/2.1.6)

## [2.1.5](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.5) (2025-12-11)

- **Gemini TTS**: Added support for gemini-2.5-pro-preview-tts

📦 **npm**: [`mulmocast@2.1.5`](https://www.npmjs.com/package/mulmocast/v/2.1.5)

## [2.1.4](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.4) (2025-12-11)

- **BGM music**: Added BGM (background music) support

📦 **npm**: [`mulmocast@2.1.4`](https://www.npmjs.com/package/mulmocast/v/2.1.4)

## [2.1.3](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.3) (2025-12-10)

- **Wipe transition fix**: Fixed wipe transition to complete full 0-100% and auto-limit duration

📦 **npm**: [`mulmocast@2.1.3`](https://www.npmjs.com/package/mulmocast/v/2.1.3)

## [2.1.2](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.2) (2025-12-09)

- **Wipe transition offset fix**: Corrected wipe transition offset calculation

📦 **npm**: [`mulmocast@2.1.2`](https://www.npmjs.com/package/mulmocast/v/2.1.2)

## [2.1.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.1) (2025-12-08)

- Video filters

## [2.1.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.1.0) (2025-12-08)

- Beat transition
- Transition
- Transition refactor
- Create video test
- findMissingIndex and VideoId
- Wipe transitions

## [2.0.9](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.9) (2025-12-06)

- **API key refactor**: Cleaned up API key handling
- **Dependency updates**: Security and package updates

📦 **npm**: [`mulmocast@2.0.9`](https://www.npmjs.com/package/mulmocast/v/2.0.9)

## [2.0.8](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.8) (2025-11-28)

- **Kotodama TTS**: Added Kotodama TTS support (https://kotodama.go-spiral.ai/)

📦 **npm**: [`mulmocast@2.0.8`](https://www.npmjs.com/package/mulmocast/v/2.0.8)

## [2.0.7](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.7) (2025-11-28)

- **Error handling improvements**: Better error handling for Gemini, ElevenLabs, and Replicate APIs
- **Aspect ratio refactor**: Improved aspect ratio handling
- **Documentation**: Added TTS docs, feature.md, and script index

📦 **npm**: [`mulmocast@2.0.7`](https://www.npmjs.com/package/mulmocast/v/2.0.7)

## [2.0.6](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.6) (2025-11-27)

- **Long Gemini video**: Improved support for long Gemini video generation

📦 **npm**: [`mulmocast@2.0.6`](https://www.npmjs.com/package/mulmocast/v/2.0.6)

## [2.0.5](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.5) (2025-11-25)

- **NanoBanana aspect ratio**: Added aspect ratio support for NanoBanana

📦 **npm**: [`mulmocast@2.0.5`](https://www.npmjs.com/package/mulmocast/v/2.0.5)

## [2.0.4](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.4) (2025-11-25)

- **Gemini TTS**: Added Gemini TTS support

📦 **npm**: [`mulmocast@2.0.4`](https://www.npmjs.com/package/mulmocast/v/2.0.4)

## [2.0.3](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.3) (2025-11-21)

- **GPT Image 1 Mini**: Added gpt-image-1-mini support
- **GenAI model updates**: Updated generative AI models
- **Lip sync docs**: Documented lip sync model inputs
- **Bundle improvements**: Updated bundle data format and help

📦 **npm**: [`mulmocast@2.0.3`](https://www.npmjs.com/package/mulmocast/v/2.0.3)

## [2.0.2](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.2) (2025-11-17)

- **Sound effect & lip sync params**: Added MulmoSoundEffectParams and MulmoLipSyncParams schema types
- **CI update**: Improved CI configuration

📦 **npm**: [`mulmocast@2.0.2`](https://www.npmjs.com/package/mulmocast/v/2.0.2)

## [2.0.1](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.1) (2025-11-16)

- **MoviePrompt with images**: MoviePrompt now supports local and remote images for video generation from static images

📦 **npm**: [`mulmocast@2.0.1`](https://www.npmjs.com/package/mulmocast/v/2.0.1)

## [2.0.0](https://github.com/receptron/mulmocast-cli/releases/tag/2.0.0) (2025-11-08)

- **Zod v4 migration**: Breaking change — updated internal JSON validation library from Zod v3 to Zod v4

📦 **npm**: [`mulmocast@2.0.0`](https://www.npmjs.com/package/mulmocast/v/2.0.0)
