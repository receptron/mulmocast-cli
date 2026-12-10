# Plan: Anthropic default → claude-sonnet-5-5 (#1616)

## Background
`claude-sonnet-5-5` is Anthropic's named successor of the retired `claude-sonnet-4-5`. It rejects `temperature`, which `@graphai/anthropic_agent` <= 2.1.1 always sent (receptron/graphai#1359). 2.1.2 (receptron/graphai#1403) sends it only when the caller sets it; mulmocast never sets it.

## Changes
- `@graphai/anthropic_agent` `^2.1.0` → `^2.1.2`.
- `provider2LLMAgent.anthropic`: `defaultModel` → `claude-sonnet-5-5`, added to `models`; comment updated.
- `modelPricing.anthropic["claude-sonnet-5-5"]` from Anthropic's pricing page, `asOf` the day checked.
- Script templates that name the Anthropic model (`scripts/templates/html.json`, `presentation.json`) → `claude-sonnet-5-5`; `src/data/*` regenerated with `yarn template`.

## Not changed
- `claude-sonnet-4-6` stays in the list (active).
- `@anthropic-ai/sdk` 1.x is a dependency of `@graphai/anthropic_agent`, not of mulmocast.

## Verification
- Clean install from the committed lockfile, lint / build / `typecheck:test`, unit suites.
- A real Messages API call through GraphAI + `@graphai/anthropic_agent@2.1.2` with the new default.
