# Plan: choose the model translation uses (#1159)

## Problem

`translate.ts` sends no `model`, so `@graphai/openai_agent` uses its own default `gpt-4o`. On Azure OpenAI a resource without a `gpt-4o` deployment gets a 404, and there is no way to point translation elsewhere. `--llm_model` only reaches `mulmo tool scripting` / `story_to_script`.

## Change

- `src/utils/translate_model.ts` (pure): `TRANSLATE_DEFAULT_MODEL` (`gpt-4o`, moved from `estimate_usage.ts`), `TRANSLATE_MODEL_KEY` (`LLM_OPENAI_MODEL`), `resolveTranslateModel(settings, env)` — settings before env, trimmed, empty means unset.
- `settings2GraphAIConfig`: when a model is resolved, set `config.openAIAgent.model`. Only `openAIAgent`: other agents' configs never get it.
- `estimateUsage` gains an optional `translateModel`; the CLI `--estimate` passes the resolved one, so the estimate prices the model that will run.
- Docs: README Azure block, `docs/azure_openai_usage.md`, `docs/api.md` settings example.

## Why it has no side effect

- Unset (the default for everyone today): `settings2GraphAIConfig` returns the same object as before and the estimate uses `gpt-4o`.
- Only the prefixed `LLM_OPENAI_MODEL` is read, not `OPENAI_MODEL`, which other tools commonly set.
- GraphAI merges `config` under node `params`, so the tools that pass `--llm_model` as a node param keep it. In `src/actions/`, `openAIAgent` is used only by translate.

## Tests

`test/utils/test_translate_model.ts`: resolver both directions; config change on `openAIAgent` only and none when unset; the configured model reaches an `openAIAgent` node through GraphAI and the translate graph's node sets no `params`; estimator default and override; `printUsageEstimate` reads the env.
