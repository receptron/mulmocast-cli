import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";

import path from "node:path";
import { fileURLToPath } from "node:url";

import { getJingleFilePath, getJingleScores, renderJingleScores, validateJingleScores, writeFileAtomically } from "../../src/utils/jinglescript.js";
import { getSoundEffectPlacements } from "../../src/agents/add_bgm_agent.js";
import { mulmoBeatSchema, mulmoBeatSoundEffectSchema } from "../../src/types/schema.js";
import { getBeatAudioPathOrUrl } from "../../src/actions/audio.js";
import type { MulmoStudioContext } from "../../src/types/index.js";
import { trackedTmpDirs } from "../tmp_dirs.js";

const tmpDir = trackedTmpDirs("mulmo-jinglescript-test-");

const pop = {
  format: "jinglescript/1",
  tempo: 120,
  length: { seconds: 0.5 },
  tracks: [{ instrument: "pop", reverb: false, notes: [{ at: 0, vel: 0.9 }] }],
};
const badScore = { format: "jinglescript/1", tempo: 120, length: { seconds: 1 }, tracks: [{ instrument: "kazoo", notes: [{ at: 0 }] }] };

const makeContext = (soundEffects: unknown[][], audioDirPath = tmpDir(), force = false) =>
  ({
    force,
    fileDirs: { mulmoFileDirPath: "/scripts", audioDirPath },
    presentationStyle: { audioParams: { introPadding: 1, outroPadding: 0 } },
    studio: {
      script: { beats: soundEffects.map((effects) => ({ text: "", soundEffects: effects })) },
      beats: soundEffects.map((_, index) => ({ startAt: index * 2, duration: 2 })),
    },
  }) as unknown as MulmoStudioContext;

test("mulmoBeatSoundEffectSchema: accepts a jinglescript source", () => {
  assert.ok(mulmoBeatSoundEffectSchema.safeParse({ source: { kind: "jinglescript", score: pop } }).success);
  assert.strictEqual(mulmoBeatSoundEffectSchema.safeParse({ source: { kind: "jinglescript" } }).success, false);
});

test("getJingleScores: lists only jinglescript sources, with their location", () => {
  const context = makeContext([[{ source: { kind: "url", url: "https://example.com/a.wav" } }], [{ source: { kind: "jinglescript", score: pop } }]]);
  assert.deepStrictEqual(getJingleScores(context), [{ score: pop, beatIndex: 1, location: "beats[1].soundEffects[0].source.score" }]);
});

// A beat whose voice is a JingleScript score (beat.audio), with or without sound effects.
const makeVoiceContext = (audio: unknown, soundEffects: unknown[] = [], audioDirPath = tmpDir()) =>
  ({
    force: false,
    fileDirs: { mulmoFileDirPath: "/scripts", audioDirPath },
    presentationStyle: {
      audioParams: { introPadding: 1, outroPadding: 0 },
      speechParams: { speakers: { Ani: { provider: "openai", voiceId: "shimmer" } } },
    },
    studio: {
      filename: "voice",
      script: {
        audioParams: {},
        beats: [
          { text: "", soundEffects: [] },
          { speaker: "Ani", text: "うた", audio, soundEffects },
        ],
      },
      beats: [
        { startAt: 0, duration: 2 },
        { startAt: 2, duration: 2 },
      ],
    },
  }) as unknown as MulmoStudioContext;

test("mulmoBeatSchema: accepts a jinglescript score as the beat's voice", () => {
  assert.ok(mulmoBeatSchema.safeParse({ text: "かえるのうた", audio: { type: "jinglescript", score: pop } }).success);
  assert.strictEqual(mulmoBeatSchema.safeParse({ audio: { type: "jinglescript" } }).success, false);
  assert.strictEqual(mulmoBeatSchema.safeParse({ audio: { type: "jinglescript", score: pop, extra: 1 } }).success, false);
});

test("getJingleScores: lists a beat's voice before its sound effects", () => {
  const context = makeVoiceContext({ type: "jinglescript", score: pop }, [{ source: { kind: "jinglescript", score: badScore } }]);
  assert.deepStrictEqual(getJingleScores(context), [
    { score: pop, beatIndex: 1, location: "beats[1].audio.score" },
    { score: badScore, beatIndex: 1, location: "beats[1].soundEffects[0].source.score" },
  ]);
  assert.deepStrictEqual(getJingleScores(makeVoiceContext({ type: "audio", source: { kind: "path", path: "a.wav" } })), []);
});

test("validateJingleScores: names a beat's voice score in its problems", () => {
  assert.throws(() => validateJingleScores(makeVoiceContext({ type: "jinglescript", score: badScore })), /beats\[1\]\.audio\.score: tracks\[0\]\.instrument/);
});

test("renderJingleScores and the beat's audio path: the voice is rendered where the audio step reads it", async () => {
  const context = makeVoiceContext({ type: "jinglescript", score: pop });
  await renderJingleScores(context);
  const filePath = getJingleFilePath(pop, context);
  assert.strictEqual(fs.readFileSync(filePath).subarray(0, 4).toString(), "RIFF");
  const beat = context.studio.script.beats[1];
  assert.ok(beat);
  assert.strictEqual(getBeatAudioPathOrUrl("うた", context, beat), filePath);
});

test("validateJingleScores: reports every problem with its beat and effect", () => {
  const context = makeContext([[{ source: { kind: "jinglescript", score: pop } }, { source: { kind: "jinglescript", score: badScore } }]]);
  assert.throws(() => validateJingleScores(context), /beats\[0\]\.soundEffects\[1\]\.source\.score: tracks\[0\]\.instrument/);
  assert.doesNotThrow(() => validateJingleScores(makeContext([[{ source: { kind: "jinglescript", score: pop } }]])));
});

test("getJingleFilePath: identical scores share one file, different scores do not", () => {
  const context = makeContext([]);
  assert.strictEqual(getJingleFilePath(pop, context), getJingleFilePath({ ...pop }, context));
  assert.notStrictEqual(getJingleFilePath(pop, context), getJingleFilePath({ ...pop, tempo: 100 }, context));
});

test("renderJingleScores: writes a WAV, reuses it, and re-renders when forced", async () => {
  const audioDir = tmpDir();
  const context = makeContext([[{ source: { kind: "jinglescript", score: pop } }]], audioDir);
  const filePath = getJingleFilePath(pop, context);
  await renderJingleScores(context);
  assert.ok(fs.statSync(filePath).size > 44);
  assert.strictEqual(fs.readFileSync(filePath).subarray(0, 4).toString(), "RIFF");

  fs.writeFileSync(filePath, "cached");
  await renderJingleScores(context);
  assert.strictEqual(fs.readFileSync(filePath, "utf8"), "cached");

  await renderJingleScores(makeContext([[{ source: { kind: "jinglescript", score: pop } }]], audioDir, true));
  assert.strictEqual(fs.readFileSync(filePath).subarray(0, 4).toString(), "RIFF");
});

const grandpiano = {
  format: "jinglescript/1",
  tempo: 120,
  length: { seconds: 1 },
  tracks: [{ instrument: "grandpiano", notes: [{ at: 0, pitch: "C4" }] }],
};

// Runs fn with an empty sample cache and a stubbed fetch that records the URLs it was asked for.
const withStubbedSampleFetch = async (response: () => Promise<Response>, fn: (urls: string[]) => Promise<void>) => {
  const urls: string[] = [];
  const originalFetch = globalThis.fetch;
  const originalCache = process.env.JINGLESCRIPT_CACHE;
  globalThis.fetch = (async (input: string | URL | Request) => {
    urls.push(String(input));
    return response();
  }) as typeof fetch;
  process.env.JINGLESCRIPT_CACHE = tmpDir();
  try {
    await fn(urls);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalCache === undefined) {
      delete process.env.JINGLESCRIPT_CACHE;
    } else {
      process.env.JINGLESCRIPT_CACHE = originalCache;
    }
  }
};

test("renderJingleScores: a score without sampled instruments downloads nothing", async () => {
  await withStubbedSampleFetch(
    () => Promise.reject(new Error("unexpected fetch")),
    async (urls) => {
      await renderJingleScores(makeContext([[{ source: { kind: "jinglescript", score: pop } }]]));
      assert.deepStrictEqual(urls, []);
    },
  );
});

test("renderJingleScores: loads grandpiano samples, and a failed download names the beat and writes nothing", async () => {
  await withStubbedSampleFetch(
    async () => new Response("", { status: 503 }),
    async (urls) => {
      const context = makeContext([[], [{ source: { kind: "jinglescript", score: grandpiano } }]]);
      await assert.rejects(renderJingleScores(context), /beats\[1\]\.soundEffects\[0\]\.source\.score: failed to load JingleScript samples: .*HTTP 503/);
      assert.ok(urls.length > 0);
      assert.strictEqual(fs.existsSync(getJingleFilePath(grandpiano, context)), false);
    },
  );
});

test("getSoundEffectPlacements: a jinglescript source plays its rendered file", () => {
  const context = makeContext([[], [{ source: { kind: "jinglescript", score: pop }, startAt: 0.5 }]]);
  assert.deepStrictEqual(getSoundEffectPlacements(context), [{ file: getJingleFilePath(pop, context), startAt: 3.5, volume: 1, loop: false }]);
});

test("writeFileAtomically: writes the file and leaves no temporary file", () => {
  const dir = tmpDir();
  const filePath = path.join(dir, "a.wav");
  writeFileAtomically(filePath, new Uint8Array([1, 2, 3]));
  assert.deepStrictEqual([...fs.readFileSync(filePath)], [1, 2, 3]);
  assert.deepStrictEqual(fs.readdirSync(dir), ["a.wav"]);
});

test("writeFileAtomically: a failed write leaves neither the target nor a temporary file", () => {
  const dir = tmpDir();
  const filePath = path.join(dir, "missing-subdir", "a.wav");
  assert.throws(() => writeFileAtomically(filePath, new Uint8Array([1])));
  assert.strictEqual(fs.existsSync(filePath), false);
  assert.deepStrictEqual(fs.readdirSync(dir), []);
});

test("renderJingleScores with a beat index renders only that beat's scores (the per-beat audio API)", async () => {
  const audioDir = tmpDir();
  const tick = { ...pop, tempo: 90 };
  const context = makeContext([[{ source: { kind: "jinglescript", score: pop } }], [{ source: { kind: "jinglescript", score: tick } }]], audioDir);
  await renderJingleScores(context, 1);
  assert.strictEqual(fs.existsSync(getJingleFilePath(pop, context)), false);
  assert.strictEqual(fs.readFileSync(getJingleFilePath(tick, context)).subarray(0, 4).toString(), "RIFF");
});

test("renderJingleScores for one beat is not stopped by an invalid score in another beat", async () => {
  const context = makeContext([[{ source: { kind: "jinglescript", score: badScore } }], [{ source: { kind: "jinglescript", score: pop } }]]);
  await renderJingleScores(context, 1);
  assert.strictEqual(fs.readFileSync(getJingleFilePath(pop, context)).subarray(0, 4).toString(), "RIFF");
  await assert.rejects(renderJingleScores(context), /beats\[0\]\.soundEffects\[0\]\.source\.score: tracks\[0\]\.instrument/);
  await assert.rejects(renderJingleScores(context, 0), /beats\[0\]\.soundEffects\[0\]/);
});

test("renderJingleScores: a render that fails names where its score is", async () => {
  const sung = {
    format: "jinglescript/1",
    tempo: 120,
    length: { seconds: 2 },
    tracks: [{ instrument: "organ", sing: { engine: "neutrino" }, notes: [{ at: 1, pitch: "C4", lyric: "か" }] }],
  };
  const before = process.env.NEUTRINO_DIR;
  process.env.NEUTRINO_DIR = "/nonexistent/NEUTRINO";
  try {
    const context = makeVoiceContext({ type: "jinglescript", score: sung });
    await assert.rejects(renderJingleScores(context), /beats\[1\]\.audio\.score: failed to render the JingleScript score: NEUTRINO was not found/);
  } finally {
    if (before === undefined) {
      delete process.env.NEUTRINO_DIR;
    } else {
      process.env.NEUTRINO_DIR = before;
    }
  }
});

test("validateJingleScores: every JingleScript score in the script templates is valid", () => {
  const templatesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../scripts/templates");
  const scriptsWithScores = fs
    .readdirSync(templatesDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => ({ file, script: JSON.parse(fs.readFileSync(path.join(templatesDir, file), "utf-8")) }))
    .filter(({ script }) => JSON.stringify(script).includes('"jinglescript"'));
  assert.ok(scriptsWithScores.some(({ file }) => file === "hollywood_presentation.json"));
  scriptsWithScores.forEach(({ file, script }) => {
    const soundEffects = script.beats.map((beat: { soundEffects?: unknown[] }) => beat.soundEffects ?? []);
    assert.doesNotThrow(() => validateJingleScores(makeContext(soundEffects)), file);
  });
});
