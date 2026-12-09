# Plan: drop the retired claude-sonnet-4-5 from the Anthropic model list (#1616)

## Background
`claude-sonnet-4-5-20250929` was retired on the Claude API on 2026-11-30 (Anthropic's model deprecations page); requests to it return 404. It is still listed in `provider2LLMAgent.anthropic.models`, so `mulmo tool info` advertises a model that cannot answer.

## Changes (`src/types/provider2agent.ts`)
- Remove `claude-sonnet-4-5-20250929` from `provider2LLMAgent.anthropic.models`.
- Reword the default-model comment from future to past tense.
- Keep the `modelPricing.anthropic["claude-sonnet-4-5-20250929"]` row so usage records from earlier runs still price.

## Not changed
- The default model (`claude-sonnet-4-6`). Moving it to `claude-sonnet-5-5` waits on receptron/graphai#1359 and is a separate PR.
