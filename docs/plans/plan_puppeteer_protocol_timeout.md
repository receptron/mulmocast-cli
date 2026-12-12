# Puppeteer protocolTimeout + screenshot retry (#1366)

## Problem

No `puppeteer.launch` sets `protocolTimeout`, and nothing can override it, so a screenshot slower than Puppeteer's 180 s default (a loaded host, a slow CDN) fails the whole render — for an animated beat, one frame out of many fails the beat. The failure is a `ProtocolError` whose message reads `Page.captureScreenshot timed out. Increase the 'protocolTimeout' …`.

## Change

- `src/utils/puppeteer_timeout.ts` (pure): `resolveProtocolTimeoutMs(raw)` — a positive integer no larger than Node's timer limit (`MAX_TIMER_DELAY_MS`; larger delays fire after 1 ms), otherwise Puppeteer's default `180_000`; `isPuppeteerTimeoutError(error)` — `TimeoutError`, or a `ProtocolError` saying "timed out"; `retryOnPuppeteerTimeout(operation, { attempts, delayMs, sleep, onRetry })` — retries only timeouts.
- Every launch (`html_render.ts` ×4, `pdf.ts`, `puppeteer_crawler_agent.ts`) passes `protocolTimeout` from `MULMO_PUPPETEER_PROTOCOL_TIMEOUT_MS`.
- Every `page.screenshot` in `html_render.ts` (single image, each animation frame, final frame) goes through the retry: 3 attempts, 1 s apart.

## Behaviour preserved

- Unset or invalid env → `180_000`, Puppeteer's own default, so launches behave as before.
- A screenshot that succeeds runs once. Errors other than timeouts are rethrown on the first attempt.

## Tests

`test/utils/test_puppeteer_timeout_wiring.ts` — reads `src/`: every `puppeteer.launch` passes `protocolTimeout`, and `.screenshot(` appears only inside the retry wrapper.

`test/utils/test_puppeteer_timeout.ts` — env parsing (valid / invalid), the error predicate against Puppeteer's real error classes (both directions), retry count, delay, rethrow of the last error and of non-timeouts.
