# Plan: OpenRouter in estimateUsage and runtime cost (#1674)

## Problem
`estimateUsage` under-reported `provider: "openrouter"`: no TTS record, image records with only `imageCount`, no `costUSD`; the image agent dropped OpenRouter's `usage.cost`.

## Changes
- `modelPricing.openrouter`: TTS (per character), `openai/gpt-image-*` and the OpenRouter LLM list (per token), taken from OpenRouter's public model list (`https://openrouter.ai/api/v1/models`), `asOf` the day checked.
- `estimate_usage.ts`: OpenRouter TTS builder (`inputChars`); OpenRouter image metrics — `openai/gpt-image-*` via OpenAI's output-token table (estimated), other models `imageCount` + heuristic input tokens, unpriced.
- Runtime: `AgentUsage` / `UsageRecord` gain optional `costUSD`; the image agent and the usage callback (LLM `usage.cost`) carry it when the provider returns a number.
- `docs/api.md`: agent table rows, `costUSD` field, Known gaps entry for unpriced OpenRouter image models.

## Not changed
- Non-OpenAI OpenRouter image models stay unpriced: the image output token count per image is not published.
- OpenRouter TTS runtime cost: the speech endpoint returns audio bytes only.

## Verification
- Unit tests for each branch above; mutation of each branch fails a test.
- No real OpenRouter call (no key available locally).
