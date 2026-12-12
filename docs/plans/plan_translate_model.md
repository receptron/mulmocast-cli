# Plan: choose the model translation uses (#1159)

## Problem

`translate.ts` sends no `model`, so `@graphai/openai_agent` uses its own default `gpt-4o`. On Azure OpenAI a resource without a `gpt-4o` deployment gets a 404, and there is no way to point translation elsewhere. `--llm_model` only reaches `mulmo tool scripting` / `story_to_script`.

## Change

- `src/utils/translate_model.ts` (pure): `TRANSLATE_DEFAULT_MODEL` (`gpt-4o`, moved from `estimate_usage.ts`), `TRANSLATE_MODEL_KEY` (`LLM_OPENAI_MODEL`), `resolveTranslateModel(settings, env)` — settings before env, trimmed; a blank value counts as unset at either level.
- `settings2GraphAIConfig`: when a model is resolved, set `config.openAIAgent.model`. Only `openAIAgent`: other agents' configs never get it.
- `estimateUsage` gains an optional `translateModel`; the CLI `--estimate` passes the resolved one, so the translate records name the model that will run. It is priced when `modelPricing` has that `openai` model; any other name (an Azure deployment name) gets no `costUSD` and is counted as "without pricing data", like every other unpriced model.
- Docs: README Azure block, `docs/azure_openai_usage.md`, `docs/api.md` settings example.

## Why it has no side effect

- Unset (the default for everyone today): `settings2GraphAIConfig` returns the same object as before and the estimate uses `gpt-4o`.
- Only the prefixed `LLM_OPENAI_MODEL` is read, not `OPENAI_MODEL`, which other tools commonly set.
- GraphAI merges `config` under node `params`, so the tools that pass `--llm_model` as a node param keep it. In `src/actions/`, translate's node is the only `openAIAgent` node without a model param; `images.ts` also registers `openAIAgent`, but its nodes pass the model as a param, which wins over config.

## Tests

`test/utils/test_translate_model.ts`: resolver both directions (a blank setting falls through to env); config change on `openAIAgent` only and none when unset; the configured model reaches `openAIAgent` through the real `translate_graph_data` (stub merges config and params as the agent does); estimator default and override; `printUsageEstimate` reads the env.
