# mulmocast — Programmatic API reference

Two ways to consume mulmocast from another project:

1. **As a CLI** — spawn the `mulmo` binary from `node_modules/.bin/mulmo`. Simple, language-agnostic. See `../mulmo-demo/server/mulmo/runner.ts` for a reference implementation that drives generation via `spawn`.
2. **As a library** — import directly from the published `mulmocast` package. Lets you drive the per-beat pipeline, pass progress callbacks, supply API keys at runtime, and collect token / billing usage. See `../mulmocast-app/src/main/mulmo/` for a reference (Electron app driving mulmocast in-process).

This doc covers the library path.

## Install

```bash
yarn add mulmocast
# Plus the system deps the underlying agents need:
#   - ffmpeg (audio / video)
#   - chromium (puppeteer; auto-installed by `npx puppeteer browsers install chrome`)
```

Node 22.22.2+, 24.15+ or 26+ required (`engines.node` is `^22.22.2 || ^24.15.0 || >=26.0.0`, the range jsdom 30 supports). The package is ESM-only (`"type": "module"`).

## Public API surface

What `import { … } from "mulmocast"` gives you, by area:

| Area                    | Exports                                                                                                                                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Context / scripts       | `getFileObject`, `initializeContextFromFiles`, `MulmoStudioContext`, `MulmoStudioContextMethods`, `MulmoScript`, `mulmoScriptSchema`, `MulmoScriptMethods`                                               |
| Actions (full-pipeline) | `images`, `audio`, `movie`, `pdf`, `captions`, `translate`, `bundle`, `markdown`, `html`, `mulmoViewerBundle`                                                                                            |
| Per-beat (granular)     | `generateBeatImage`, `generateBeatAudio`, `generateReferenceImage`, `getBeatAudioPathOrUrl`, `translateBeat`                                                                                             |
| Settings & i18n         | `settings2GraphAIConfig` (via `args.settings`), `setMulmoErrorFormatter`, `bundleTargetLang`                                                                                                             |
| Progress callbacks      | `addSessionProgressCallback`, `removeSessionProgressCallback`                                                                                                                                            |
| Logging                 | `setGraphAILogger`                                                                                                                                                                                       |
| Path helpers            | `getOutputStudioFilePath`, `getOutputMultilingualFilePath`, `getOutputVideoFilePath`, `getOutputPdfFilePath`, `getReferenceImagePath`, `getBeatPngImagePath`, `getCaptionImagePath`, `getBeatMoviePaths` |
| Usage tracking          | `UsageCollector`, `UsageRecord`, `UsageCollectorAPI`, `AgentUsage` (see [Usage tracking](#usage-tracking) below)                                                                                         |
| Usage estimation        | `estimateUsage`, `UsageEstimate`, `EstimatedMetric`, `modelPricing`, `ModelPricing` (see [Pre-run estimation](#pre-run-estimation-estimateusage) below)                                                  |
| Agents (direct use)     | `puppeteerCrawlerAgent`, `validateSchemaAgent`, all `image*Agent` / `tts*Agent` / `movie*Agent` / `lipsync*Agent` agents                                                                                 |

## Browser: rendering beats as HTML fragments

`import { … } from "mulmocast/browser"` — a separate entry point with no Node dependencies,
so it bundles for the browser. Everything above is Node-only; this is not.

To see it running, the [MulmoScript playground](https://receptron.github.io/mulmocast-beat-editor/)
renders every beat type this way, driven as a host would, and takes a pasted MulmoScript.

| Export                                               | What it is                                                |
| ---------------------------------------------------- | --------------------------------------------------------- |
| `beatToHtml(beat, { idPrefix })`                     | A beat as markup, or `undefined` for one it cannot render |
| `supportedBeatTypes`                                 | The `image.type` values it renders                        |
| `BeatHtmlFragment`, `BeatHtmlOptions`, `BeatRuntime` | Its types                                                 |

```ts
import { beatToHtml, supportedBeatTypes } from "mulmocast/browser";

const fragments = script.beats.map((beat, index) => beatToHtml(beat, { idPrefix: `beat-${index}` }));
```

`idPrefix` must match `[A-Za-z_][A-Za-z0-9_-]*` and `beatToHtml` throws otherwise. Derive it
from the beat's index (`beat-3`, not `3` — an element id cannot start with a digit); a beat's
own `id` comes from the script and is unrestricted. The prefix has to be unique per beat and
stable across re-renders, which is why the library cannot pick it.

The other options carry what a beat alone does not say, and are all optional:

| Option            | What it is                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------- |
| `slideTheme`      | The deck's `slideParams.theme`, for `slide`, `chart` and `mermaid` beats                                      |
| `backgroundImage` | The deck's `imageParams.backgroundImage`                                                                      |
| `branding`        | The deck's `slideParams.branding` (logo and background), for `slide` beats                                    |
| `resolveMediaUrl` | `(source) => url` for background and branding images; default: a url as written, a path as written, no base64 |

A beat's own `backgroundImage` / `branding` wins over the deck's, and a beat-level `null`
switches the deck's off — the order the PNG render uses. Backgrounds and branding are
usually local files, which only the host knows how to serve: pass `resolveMediaUrl`.

### What the host is responsible for

**Sanitizing.** A beat is user data and the markup is not sanitized — `html_tailwind` beats
are raw author markup by design. Sanitize before inserting into a DOM.

**Providing Tailwind.** Most fragments are styled with Tailwind utility classes. This is
_not_ in `requires`, which names only the JavaScript runtimes a host must load and execute.
A page without Tailwind renders the markup unstyled rather than failing, which is why it is
worth saying rather than leaving to be discovered.

Measured per beat, because it varies by the shape of the beat and not only by its type:

| Beat                        | Utility classes                                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `image`, `movie`            | always                                                                                                            |
| `slide`, `chart`, `mermaid` | always, and they also need `slideUtilityCss` from `@mulmocast/deck` — deck draws all three                        |
| `markdown`                  | when the markdown is a layout object, a `2x2`, or contains a mermaid fence; a plain markdown string produces none |
| `textSlide`                 | none                                                                                                              |
| `html_tailwind`             | whatever the author wrote — the name is a promise the author makes, not one this module keeps                     |

**Loading the shared runtimes once for the page**, not once per beat. A fragment names what
it needs rather than pulling it in:

| Field            | Meaning                                                                                                                                                                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `requires`       | `"chart"` → Chart.js, `"mermaid"` → mermaid. Absent when the beat needs neither                                                                                                                                                                                                |
| `chartPlugins`   | Extra Chart.js plugin CDNs for this beat's chart type                                                                                                                                                                                                                          |
| `css`            | Rules the fragment needs, already scoped. Absent when it needs none                                                                                                                                                                                                            |
| `mermaidTheme`   | Which mermaid theme suits the beat's background                                                                                                                                                                                                                                |
| `documentCss`    | Rules for the whole document as the PNG applies them: a `textSlide` / `markdown` beat's background image on `html` / `body`, or an animated `html_tailwind` beat's pause rules. Apply it only where the beat owns the document (an iframe, a print page) — it cannot be scoped |
| `documentScript` | An `html_tailwind` beat's `<script>` elements (author `script`, swipe driver, animation runtime and final frame). Only for a host that gives the beat its own document and runs scripts                                                                                        |

**Driving what a `<script>` would have driven.** This module generates no `<script>` —
one injected through `innerHTML` does not execute and does not survive sanitizing, so a
chart's config rides on its canvas as `data-mulmo-chart` instead, the same shape
`@mulmocast/deck` uses for slides. That says nothing about a script an author _wrote_: a
`<script>` in an `html_tailwind` beat's markup, in raw HTML inside a `markdown` beat, or in
a `textSlide` field reaches the fragment verbatim, because this module does not sanitize.
Sanitize before inserting, as above. One host loop drives what this module does generate:

```ts
document.querySelectorAll<HTMLCanvasElement>("canvas[data-mulmo-chart]").forEach((canvas) => {
  const config = canvas.dataset.mulmoChart;
  const context = canvas.getContext("2d");
  if (!config || !context) return;
  const chart = JSON.parse(config);
  // Fill the box the slide gives the canvas, as deck's own driver does.
  chart.options = { ...chart.options, responsive: true, maintainAspectRatio: false };
  new Chart(context, chart);
});
mermaid.init(undefined, document.querySelectorAll(".mermaid"));
```

The two guards are not ceremony: `dataset.mulmoChart` is `string | undefined` and
`getContext` returns `null` on a canvas that already has a context of another kind, and
Chart.js throws on either.

### What renders, and what does not

All eight `image.type` values render. `chart` and `mermaid` are drawn by `@mulmocast/deck` as
a one-block `figure` slide, themed like `slide` beats (`slideTheme`, else `corporate`); the
PNG / movie path still uses its own templates, so the two look different.

Backgrounds follow the PNG render: `textSlide` / `markdown` get `documentCss`, `chart` /
`mermaid` get the figure slide's background layer, and `slide` beats get their branding and
`reference` line. A named `style` on a `chart` / `mermaid` beat is not applied — it is
markdown-style CSS for the PNG templates, and deck draws these beats in the slide theme.

Two carry limits from the browser rather than choice:

- **`mermaid`** renders `code.kind === "text"` only; `url`, `path` and `base64` are resolved
  by a Node fetch/filesystem path.
- **`image` / `movie`** emit the src the source names. A `base64` source renders nothing —
  the schema carries no media type to build a `data:` URI from.

An `html_tailwind` beat's `html` is the beat at rest: an author `script`, swipe animations and
frame-based `animation` all need script execution, which markup injected through `innerHTML`
cannot do. They come back separately as `documentScript`. A host that gives the beat a document
of its own and lets it run scripts (an iframe with `allow-scripts`) appends it to the body and
gets what the PNG shows — for an animation, its final frame, drawn on `load`. A beat that is only
a `script` comes back with empty `html` and a `documentScript`; a host that does not run scripts
should treat empty `html` as nothing to show.

## Lifecycle: from MulmoScript JSON to rendered video

```ts
import { getFileObject, initializeContextFromFiles, audio, images, captions, movie, setGraphAILogger, UsageCollector } from "mulmocast";

setGraphAILogger(false); // suppress noisy debug logs from GraphAI

const files = getFileObject({
  basedir: "/path/to/project",
  outdir: "/path/to/project/output",
  file: "script.json", // MulmoScript JSON in basedir
});

const context = await initializeContextFromFiles(
  files,
  /* raiseError */ true,
  /* force      */ false,
  /* withBackup */ true,
  /* captionLang */ undefined,
  /* targetLang  */ undefined, // set e.g. "ja" to translate to Japanese
  /* beatIndex   */ undefined, // limit to a single beat for re-renders
);
if (!context) throw new Error("Context init failed");

// Attach a UsageCollector if you want billing-grade token counts back:
context.usageCollector = new UsageCollector();

// Run the pipeline. Same chain as the `mulmo movie` CLI command.
await audio(context).then(images).then(captions).then(movie);

// After completion you can read usage:
const usage = context.usageCollector!.snapshot();
console.log(usage); // UsageRecord[]
```

## Actions

All actions take `(context, args?)` and mutate `context.studio` in place. The optional `args.settings` lets you pass per-call API keys instead of relying on `process.env`.

| Action                            | Purpose                                                                                      | Required dependencies                    |
| --------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `audio(context, args?)`           | TTS per beat → combined mp3                                                                  | TTS provider key (`OPENAI_API_KEY` etc.) |
| `images(context, args?)`          | Generate per-beat images (and html/movie media)                                              | Image provider key                       |
| `captions(context, args?)`        | Render caption overlays for the video                                                        | none (ffmpeg only)                       |
| `movie(context, args?)`           | Combine audio + images + captions into mp4                                                   | ffmpeg                                   |
| `pdf(context, mode, size, args?)` | Render PDF (`slide`/`talk`/`handout` × `a4`/`letter`/…)                                      | puppeteer                                |
| `translate(context, args?)`       | LLM-translate beat text into `args.targetLangs` (default: context.lang + captionParams.lang) | LLM key                                  |
| `bundle(context, args?)`          | Translate + render + zip up `<filename>_viewer.html` + assets                                | All of the above                         |
| `markdown(context, imageWidth?)`  | Emit a Markdown rendering                                                                    | image keys (if not cached)               |
| `html(context, imageWidth?)`      | Emit a standalone HTML rendering                                                             | image keys (if not cached)               |
| `mulmoViewerBundle(context)`      | Zip the bundle artifact (no AI; runs after bundle)                                           | none                                     |

### Args shape

```ts
type PublicAPIArgs = {
  settings?: Record<string, string>; // API keys keyed by env-var name
  callbacks?: CallbackFunction[]; // GraphAI per-node callbacks (passed to every GraphAI in the action)
};
```

`settings` keys are merged into the GraphAI agent config (see [Settings & API keys](#settings--api-keys)).

## Per-beat APIs

Useful when you want to re-render a single beat after the user edits the script:

```ts
import { generateBeatImage, generateBeatAudio, translateBeat } from "mulmocast";

// Re-generate image for beat 3 (force-bypassing cache)
await generateBeatImage({
  index: 3,
  context,
  args: { forceImage: true, callbacks: [] },
});

// Re-generate audio for beat 3
await generateBeatAudio({ index: 3, context, args: {} });

// Translate beat 3 to Japanese
await translateBeat(3, context, ["ja"]);
```

`generateReferenceImage` / `generateReferenceMovie` are for the `presentationStyle.imageParams.images` reference catalog (character / asset images reused across beats).

## Settings & API keys

Two equivalent options:

**Option A: process.env** (matches the CLI's `.env` file convention)

```bash
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=AIzaSy...
ANTHROPIC_API_TOKEN=sk-ant-...
REPLICATE_API_TOKEN=r8_...
ELEVENLABS_API_KEY=...
KOTODAMA_API_KEY=...
BROWSERLESS_API_TOKEN=...
```

**Option B: pass `args.settings`** at every action call (lets multi-tenant servers attach per-request credentials):

```ts
const settings = {
  OPENAI_API_KEY: "sk-...",
  GEMINI_API_KEY: "AIzaSy...",
};
await audio(context, { settings });
await images(context, { settings });
```

### Azure OpenAI

For Azure-hosted OpenAI use service-prefixed keys (see `../mulmocast-app/src/main/mulmo/handler_generator.ts` for a working example):

```ts
const settings = {
  IMAGE_OPENAI_API_KEY: azureKey,
  IMAGE_OPENAI_BASE_URL: "https://my-resource.openai.azure.com/",
  TTS_OPENAI_API_KEY: azureKey,
  TTS_OPENAI_BASE_URL: "https://my-resource.openai.azure.com/",
  LLM_OPENAI_API_KEY: azureKey,
  LLM_OPENAI_BASE_URL: "https://my-resource.openai.azure.com/",
  LLM_OPENAI_API_VERSION: "2025-04-01-preview",
  LLM_OPENAI_MODEL: "my-gpt-4o-deployment", // optional: the model translation uses (default gpt-4o)
};
```

### Vertex AI (Google)

For Vertex-hosted Veo/Imagen/Gemini, set `vertexai_project` in MulmoScript's `imageParams` / `movieParams` and authenticate via Google ADC (`gcloud auth application-default login`). See [`docs/vertexai_en.md`](./vertexai_en.md).

## Progress callbacks

Mulmocast exposes a session-level callback (separate from GraphAI node callbacks):

```ts
import { addSessionProgressCallback, removeSessionProgressCallback } from "mulmocast";

const cb = (data: unknown) => {
  // data is { sessionType, index, id, in } per beat state transition
  myUi.send("progress-update", data);
};
addSessionProgressCallback(cb);
try {
  await audio(context).then(images).then(captions).then(movie);
} finally {
  removeSessionProgressCallback(cb);
}
```

For GraphAI-level node callbacks (e.g. node started / completed), pass `args.callbacks: CallbackFunction[]` to the action.

## Usage tracking

The `usageCollector` slot on `MulmoStudioContext` is the **only** place mulmocast surfaces token / per-second / per-char usage. The API/billing layer reads it; mulmocast does not maintain a rate table.

### Setup

```ts
import { UsageCollector } from "mulmocast";

context.usageCollector = new UsageCollector();
await audio(context).then(images).then(captions).then(movie);
const records = context.usageCollector.snapshot();
```

A `UsageCollector` is automatically created inside `initializeContextFromFiles` — you only need to construct one manually if you bypass that helper.

### `UsageRecord` shape

```ts
type UsageRecord = {
  agent: string; // "imageOpenaiAgent" | "ttsGeminiAgent" | "openAIAgent" | …
  provider: string; // "openai" | "google" | "replicate" | "elevenlabs" | "kotodama" | "gemini" | "anthropic" | "groq" | "openrouter" | "trustedrouter"
  model: string; // resolved model name as actually used
  beatIndex?: number; // from the mapAgent that dispatched the call
  inputTokens?: number; // LLM / token-billed image / Gemini TTS
  outputTokens?: number;
  totalTokens?: number;
  predictSec?: number; // Replicate (metrics.predict_time) and Veo (ffprobed mp4)
  inputChars?: number; // char-billed TTS (openai legacy / google / kotodama / elevenlabs / openrouter / trustedrouter)
  costUSD?: number; // billed amount the provider reported (OpenRouter / TrustedRouter usage.cost), when present
  cached: boolean; // always false in practice — cache hits don't fire the callback at all
  retryAttempt?: number; // from log.retryCount
  timestamp: string; // ISO-8601
};
```

### `AgentUsage` shape (agent-side contract)

Each AI agent returns this minimal shape; the GraphAI callback enriches it into a `UsageRecord` before pushing to the collector.

```ts
type AgentUsage = {
  provider: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  predictSec?: number;
  inputChars?: number;
  costUSD?: number; // billed amount the provider reported (OpenRouter's or TrustedRouter's usage.cost)
};
```

### What each agent populates

| Agent                                         | Provider   | Model(s)                                                       | inputTokens | outputTokens | totalTokens | predictSec        | inputChars                                               |
| --------------------------------------------- | ---------- | -------------------------------------------------------------- | ----------- | ------------ | ----------- | ----------------- | -------------------------------------------------------- |
| `imageOpenaiAgent`                            | openai     | `gpt-image-2.5-sunburst`, `gpt-image-2.5-flare`, …             | ✅          | ✅           | ✅          | —                 | —                                                        |
| `imageGenAIAgent`                             | google     | `gemini-2.5-flash-image`, `gemini-3.x-image-preview`           | ✅          | ✅           | ✅          | —                 | —                                                        |
| `imageReplicateAgent`                         | replicate  | `black-forest-labs/flux-*`, `ideogram-ai/*`, `recraft-ai/*`, … | —           | —            | —           | ✅                | —                                                        |
| `movieGenAIAgent`                             | google     | `gemini-omni-1.1-flash`, `veo-3.1-generate-001`                | —           | —            | —           | ✅ (ffprobed mp4) | —                                                        |
| `movieReplicateAgent`                         | replicate  | `kwaivgi/kling-*`, `bytedance/seedance-*`, …                   | —           | —            | —           | ✅                | —                                                        |
| `soundEffectReplicateAgent`                   | replicate  | mmaudio etc.                                                   | —           | —            | —           | ✅                | —                                                        |
| `lipSyncReplicateAgent`                       | replicate  | sync-*                                                         | —           | —            | —           | ✅                | —                                                        |
| `ttsOpenaiAgent` (tts-1, tts-1-hd)            | openai     | `tts-1`, `tts-1-hd`                                            | —           | —            | —           | —                 | ✅                                                       |
| `ttsOpenaiAgent` (gpt-4o-mini-tts)            | openai     | `gpt-4o-mini-tts`                                              | —           | —            | —           | —                 | ✅ (token billing — see [Known gaps](#known-gaps))       |
| `ttsGoogleAgent`                              | google     | voice tier name                                                | —           | —            | —           | —                 | ✅                                                       |
| `ttsKotodamaAgent`                            | kotodama   | speaker_id                                                     | —           | —            | —           | —                 | ✅                                                       |
| `ttsElevenlabsAgent`                          | elevenlabs | `eleven_*`                                                     | —           | —            | —           | —                 | ✅ (`character-cost` HTTP header, already post-discount) |
| `ttsGeminiAgent`                              | gemini     | `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`, …         | ✅          | ✅           | ✅          | —                 | —                                                        |
| `openAIAgent` (`@graphai/openai_agent`)       | openai     | `gpt-4o-*`, etc.                                               | ✅          | ✅           | ✅          | —                 | —                                                        |
| `geminiAgent` (`@graphai/gemini_agent`)       | google     | `gemini-*`                                                     | ✅          | ✅           | ✅          | —                 | —                                                        |
| `anthropicAgent` (`@graphai/anthropic_agent`) | anthropic  | `claude-*`                                                     | ✅          | ✅           | ✅          | —                 | —                                                        |
| `groqAgent` (`@graphai/groq_agent`)           | groq       | (Groq-hosted)                                                  | ✅          | ✅           | ✅          | —                 | —                                                        |
| `imageOpenrouterAgent`                        | openrouter | `openai/gpt-image-*`, `google/gemini-*-image`, …               | ✅          | ✅           | ✅          | —                 | — (`costUSD` from `usage.cost`)                          |
| `ttsOpenrouterAgent`                          | openrouter | `elevenlabs/*`, `mistralai/voxtral-*`                          | —           | —            | —           | —                 | ✅                                                       |
| `openRouterAgent`                             | openrouter | `openai/*`, `anthropic/*`, `google/*`                          | ✅          | ✅           | ✅          | —                 | — (`costUSD` from `usage.cost` when returned)            |
| `imageTrustedrouterAgent`                     | trustedrouter | `google/gemini-3.1-flash-image`, `openai/gpt-image-*`, …       | ✅          | ✅           | ✅          | —                 | — (`costUSD` from `usage.cost`)                          |
| `ttsTrustedrouterAgent`                       | trustedrouter | `elevenlabs/*`, `microsoft/mai-voice-*`, …                     | —           | —            | —           | —                 | ✅                                                       |
| `trustedRouterAgent`                          | trustedrouter | `openai/*`, `anthropic/*`, `google/*`, …                       | ✅          | ✅           | ✅          | —                 | — (`costUSD` from `usage.cost` when returned)            |

### CLI dump (no code change required)

For local verification of any CLI command:

```bash
# stdout (pipeable into jq)
MULMOCAST_DUMP_USAGE=1 yarn cli audio scripts/test/test_all_tts.json

# write to a file
MULMOCAST_DUMP_USAGE=/tmp/usage.json yarn cli movie scripts/test/test_veo31_lite.json
```

Payload shape:

```json
{
  "records": 5,
  "byModel": [
    {
      "provider": "openai",
      "model": "gpt-4o-mini-tts",
      "records": 1,
      "inputChars": 20,
      "inputTokens": 0,
      "outputTokens": 0,
      "totalTokens": 0,
      "predictSec": 0
    },
    {
      "provider": "gemini",
      "model": "gemini-3.8-flash-tts",
      "records": 1,
      "inputTokens": 9,
      "outputTokens": 59,
      "totalTokens": 68,
      "inputChars": 0,
      "predictSec": 0
    }
  ],
  "snapshot": [/* raw UsageRecord[] */]
}
```

`byModel` groups by `provider:model` because different models have different rate cards. The raw `snapshot` is included so the billing layer can apply its own grouping.

### Programmatic dump

```ts
import { UsageCollector } from "mulmocast";

const collector = new UsageCollector();
context.usageCollector = collector;

await audio(context).then(images).then(captions).then(movie);

const records = collector.snapshot(); // UsageRecord[]
// Send to your billing layer:
await fetch("https://billing/ingest", {
  method: "POST",
  body: JSON.stringify({ tenant: "...", records }),
});
```

The collector also supports `collector.merge(other)` (e.g. accumulate per-action and then merge) and `collector.clear()` / `collector.size`.

### Cache hits

Mulmocast caches generated media on disk. When a beat is re-run and the artifact is on disk, the agent function is **not invoked**, so no `UsageRecord` is appended. This is the correct billing behavior (the upstream API wasn't called). If you need to see "cache hit" events separately, count files in `context.fileDirs.outDirPath` yourself before/after — usage tracking deliberately stays out of cache accounting.

### Known gaps

- **gpt-4o-mini-tts** is token-billed (text input + audio output) but OpenAI does not expose per-call token usage in the response or headers (probed and documented in PR #1439 / issue #1428). `inputChars: text.length` is the only signal mulmocast surfaces at runtime; [`estimateUsage`](#pre-run-estimation-estimateusage) fills the gap with tokenized input (`o200k_base`) and audio tokens ≈ 50/s.
- **Web search** (Tavily by default for `deepResearch`; Keenable when only `KEENABLE_API_KEY` is set or `MULMO_DEEP_RESEARCH_SEARCH=keenable`; not used by the regular generation flow) is per-request billed and not surfaced. Out of scope (closed via #1446).
- **Whisper transcription** (only by `mulmo tool whisper`) is per-minute billed and not surfaced. Out of scope (closed via #1445).
- **OpenRouter images**: `openai/gpt-image-*` reuses OpenAI's output-token table (marked `estimated`); Seedream 5.0 is priced per image at its standard resolution. Other models (`google/*`, `black-forest-labs/*`) are priced by output resolution, which OpenRouter picks from the aspect ratio, so `estimateUsage` reports `imageCount` without `costUSD`. At runtime the image agent records OpenRouter's own `usage.cost` as `costUSD`. OpenRouter TTS returns audio bytes only, so its runtime record has `inputChars` and no cost.
- **TrustedRouter images**: `openai/gpt-image-*` is estimated as for OpenRouter, and `google/gemini-3.1-flash-image` is priced per 1K image, the size MulmoCast gets. Grok images are priced by quality, so `estimateUsage` reports `imageCount` without `costUSD`. As with OpenRouter, the TTS runtime record has `inputChars` and no cost.
- **Translation with `LLM_OPENAI_MODEL`**: the translate records carry the configured name. A name that is not an `openai` key in `modelPricing` (an Azure deployment name, for example) has no `costUSD`.
- **Reference images** sent as image input (`imageParams.images`, `beat.images`) are not counted in `estimateUsage` for any provider; their input charge is left out of `costUSD`.
- **Standalone CLI tools** (`mulmo tool scripting`, `mulmo tool whisper`, `mulmo tool sound_effect`) do not initialize a `MulmoStudioContext`. They are not part of the billed API surface.

### Pre-run estimation (`estimateUsage`)

```ts
import { estimateUsage } from "mulmocast";

const estimates = estimateUsage(script, { langs: ["en"], targetLangs: ["ja"] });
```

Walks the script without calling any API and returns `UsageEstimate[]` — one record per beat per process (`tts`, `image`, `htmlImage`, `movie`, `soundEffect`, `lipSync`, `translate`, `imageReference`, `movieReference`). Field names mirror `UsageRecord`, so estimates can be compared with runtime actuals per `provider:model`.

Every metric is an `EstimatedMetric` — `{ value, precision: "exact" | "estimated" }`:

- `exact`: deterministic from the script — TTS character counts, tokenized OpenAI prompts (`o200k_base` via js-tiktoken), the fixed gpt-image output-token table, explicit beat durations snapped to model-supported values.
- `estimated`: heuristic — LLM output length, speech duration derived from text, char-based token counts for non-OpenAI tokenizers, TTS input for languages whose translation doesn't exist yet.

`costUSD` (+ `pricingAsOf`) is attached when pricing is known. Prices live in `modelPricing` in `src/types/provider2agent.ts`; each entry records the date it was last verified against the provider's pricing page (`asOf`) because rates drift. Supporting a new model is a data change there, not a code change.

Options: `langs` (audio languages), `targetLangs` (translate targets; defaults to `langs` + `captionParams.lang` minus the script language), `presentationStyle` (overrides the script's own style, like the CLI `--presentation-style` flag), `processes` (restrict to a subset of processes — what a run consumes depends on the action, so `actionEstimateProcesses` maps each CLI action to its process scope: `audio` → tts+translate, `images`/`pdf` → all visual generation+translate, `movie` → everything, `translate` → translate only).

CLI equivalent: every generation command accepts `--estimate` (print the action-scoped estimate and exit without generating) and `--json` (raw `UsageEstimate[]` instead of the table). The table is rendered by `formatUsageEstimates` (also exported).

Caveats: assumes a fresh run (no cache hits — see [Cache hits](#cache-hits)); mock providers are skipped; `zsxkib/mmaudio` (sound effects) gets no `costUSD` because it bills by GPU time rather than clip duration. The function is pure and browser-compatible, but bundling it pulls in the ~2 MB `o200k_base` rank table.

### Probes (for verifying new agents)

- `scripts/probe/probe_usage.ts` — env-driven E2E probe. `USAGE_ACTION=images|audio|translate|movie`, `USAGE_SCRIPT=path/to/script.json`, `USAGE_OUTDIR=/tmp/…`. Dumps `byModel` + raw snapshot.
- `scripts/probe/probe_openai_tts_headers.ts` — header-dump probe for OpenAI TTS endpoints (#1428 research script).

Both run with real API keys against real endpoints, so be aware of cost.

## Logging

```ts
import { setGraphAILogger, setMulmoErrorFormatter } from "mulmocast";

setGraphAILogger(verbose, /* optional logged values */ { foo: "bar" });

// Optional: rewrite error messages (e.g. for i18n in the host UI)
setMulmoErrorFormatter((err) => myI18n(err));
```

## Reference implementations

- `../mulmocast-app/src/main/mulmo/` — Electron app driving mulmocast in-process. Handles per-project contexts, multi-action flows, settings passing, Azure OpenAI keys. The closest match to a programmatic consumer.
- `../mulmo-demo/server/mulmo/runner.ts` — minimalist HTTP server that spawns the `mulmo` CLI as a child process. Good template if you don't need per-call control over context/state.

## See also

- [plans/feat-usage-tracking.md](../plans/feat-usage-tracking.md) — design notes for the usage tracking work
- [docs/tts.md](./tts.md) — how to add a new TTS provider
- [docs/vertexai_en.md](./vertexai_en.md) / [docs/vertexai_ja.md](./vertexai_ja.md) — Google Vertex AI setup
- [docs/image.md](./image.md) — image plugin / htmlPrompt configuration
- [docs/Workflow.md](./Workflow.md) — overall processing flow diagram
