# Plan: OpenAI gpt-5.6-sol price and gpt-5 shutdown (#1616)

## Background
- `modelPricing.openai["gpt-5.6-sol"]` holds the promotional price, which OpenAI said ran "at least through November 21, 2026". The model page no longer mentions a promotion and lists the standard price.
- `gpt-5` shuts down on 2026-12-11 (OpenAI deprecations page). It is still in `provider2LLMAgent.openai.models`, so `mulmo tool info` advertises it.

## Changes (`src/types/provider2agent.ts`)
- `gpt-5.6-sol` price → the current standard price from https://developers.openai.com/api/docs/models/gpt-5.6-sol, `asOf` the day it was checked; drop the "promotional" note.
- Remove `gpt-5` from the OpenAI LLM model list. The list is only displayed (`tool info`), not used as a schema enum, so scripts naming `gpt-5` still validate and get the provider's error after shutdown.
- Keep the `gpt-5` pricing row: usage records from runs before the shutdown still price against it.
- Rewrite the default-model comment: OpenAI's deprecations page now names a different successor for `gpt-5`, so the old "named successor" wording is no longer true. The default stays `gpt-5.6-sol`, which has no shutdown date.

## Not changed
- The default LLM model (no shutdown date for `gpt-5.6-sol`; switching defaults is a separate decision).
- `gpt-5.6-terra` price: re-checked, unchanged.
