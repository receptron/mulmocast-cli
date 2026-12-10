# Plan: OpenRouter in estimateUsage and runtime cost (#1674)

## Problem
`estimateUsage` under-reported `provider: "openrouter"`: no TTS record, image records with only `imageCount`, no `costUSD`; the image agent dropped OpenRouter's `usage.cost`.

## Changes
- `modelPricing.openrouter`: TTS (per character), `openai/gpt-image-*` and the OpenRouter LLM list (per token), taken from OpenRouter's public model list (`https://openrouter.ai/api/v1/models`), `asOf` the day checked.
- `estimate_usage.ts`: OpenRouter TTS builder (`inputChars`); OpenRouter image metrics — `openai/gpt-image-*` via OpenAI's output-token table (estimated), other models `imageCount` + heuristic input tokens. Seedream 5.0 priced per image (standard resolution).
- Runtime: `AgentUsage` / `UsageRecord` gain optional `costUSD`; the image agent and the usage callback (LLM `usage.cost`) carry it when the provider returns a number.
- `docs/api.md`: agent table rows, `costUSD` field, Known gaps entry for unpriced OpenRouter image models.

## Not changed
- `google/*` and `black-forest-labs/*` OpenRouter image models stay unpriced: their price depends on the output resolution OpenRouter picks.
- Reference-image input is not estimated (same as every other provider); documented in Known gaps.
- OpenRouter TTS runtime cost: the speech endpoint returns audio bytes only.

## Verification
- Unit tests for each branch above; mutation of each branch fails a test.
- No real OpenRouter call (no key available locally).
