import test from "node:test";
import assert from "node:assert";
import { ProtocolError, TimeoutError } from "puppeteer";
import {
  DEFAULT_PROTOCOL_TIMEOUT_MS,
  MAX_TIMER_DELAY_MS,
  isPuppeteerTimeoutError,
  resolveProtocolTimeoutMs,
  retryOnPuppeteerTimeout,
  type RetryOptions,
} from "../../src/utils/puppeteer_timeout.js";

const SCREENSHOT_TIMEOUT_MESSAGE =
  "Page.captureScreenshot timed out. Increase the 'protocolTimeout' setting in launch/connect calls for a higher timeout if needed.";

const protocolTimeout = (): ProtocolError => {
  const error = new ProtocolError();
  error.message = SCREENSHOT_TIMEOUT_MESSAGE;
  return error;
};

test("resolveProtocolTimeoutMs keeps Puppeteer's default when unset or unusable", () => {
  assert.strictEqual(DEFAULT_PROTOCOL_TIMEOUT_MS, 180_000);
  [undefined, "", "   ", "abc", "-1", "0", "00", "1.5", "1e6", "12ms", "Infinity", "NaN", "9".repeat(20)].forEach((raw) =>
    assert.strictEqual(resolveProtocolTimeoutMs(raw), DEFAULT_PROTOCOL_TIMEOUT_MS, String(raw)),
  );
});

test("resolveProtocolTimeoutMs takes a positive integer, surrounding whitespace allowed", () => {
  assert.strictEqual(resolveProtocolTimeoutMs("600000"), 600_000);
  assert.strictEqual(resolveProtocolTimeoutMs(" 30000\n"), 30_000);
  assert.strictEqual(resolveProtocolTimeoutMs("1"), 1);
  assert.strictEqual(resolveProtocolTimeoutMs("007"), 7);
});

test("resolveProtocolTimeoutMs refuses a delay Node's timers would turn into 1 ms", () => {
  assert.strictEqual(MAX_TIMER_DELAY_MS, 2 ** 31 - 1);
  assert.strictEqual(resolveProtocolTimeoutMs(String(MAX_TIMER_DELAY_MS)), MAX_TIMER_DELAY_MS);
  [String(MAX_TIMER_DELAY_MS + 1), "4294967296", String(Number.MAX_SAFE_INTEGER)].forEach((raw) =>
    assert.strictEqual(resolveProtocolTimeoutMs(raw), DEFAULT_PROTOCOL_TIMEOUT_MS, raw),
  );
});

test("isPuppeteerTimeoutError accepts Puppeteer's two timeout shapes", () => {
  assert.strictEqual(isPuppeteerTimeoutError(protocolTimeout()), true);
  assert.strictEqual(isPuppeteerTimeoutError(new TimeoutError("Navigation timeout of 30000 ms exceeded")), true);
});

test("isPuppeteerTimeoutError rejects everything else", () => {
  const otherProtocolError = new ProtocolError();
  otherProtocolError.message = "Protocol error (Page.captureScreenshot): Target closed";
  const lookalike = new Error(SCREENSHOT_TIMEOUT_MESSAGE);
  [otherProtocolError, lookalike, new TypeError("timed out"), "timed out", undefined, null, 42, { name: "TimeoutError" }].forEach((value) =>
    assert.strictEqual(isPuppeteerTimeoutError(value), false, String(value)),
  );
});

const recordingOptions = (attempts: number) => {
  const sleeps: number[] = [];
  const retries: number[] = [];
  const options: RetryOptions = {
    attempts,
    delayMs: 5,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    onRetry: (failedAttempt) => retries.push(failedAttempt),
  };
  return { options, sleeps, retries };
};

const failingTimes = <T>(failures: unknown[], value: T) => {
  const calls = { count: 0 };
  const operation = async (): Promise<T> => {
    const failure = failures[calls.count];
    calls.count += 1;
    if (failure !== undefined) throw failure;
    return value;
  };
  return { operation, calls };
};

test("retryOnPuppeteerTimeout runs once when the first call succeeds", async () => {
  const { options, sleeps } = recordingOptions(3);
  const { operation, calls } = failingTimes([], "ok");
  assert.strictEqual(await retryOnPuppeteerTimeout(operation, options), "ok");
  assert.strictEqual(calls.count, 1);
  assert.deepStrictEqual(sleeps, []);
});

test("retryOnPuppeteerTimeout retries a timeout and returns the later success", async () => {
  const { options, sleeps, retries } = recordingOptions(3);
  const { operation, calls } = failingTimes([protocolTimeout(), protocolTimeout()], "ok");
  assert.strictEqual(await retryOnPuppeteerTimeout(operation, options), "ok");
  assert.strictEqual(calls.count, 3);
  assert.deepStrictEqual(sleeps, [5, 5]);
  assert.deepStrictEqual(retries, [1, 2]);
});

test("retryOnPuppeteerTimeout stops at the attempt limit and rethrows the last timeout", async () => {
  const { options } = recordingOptions(3);
  const last = protocolTimeout();
  const { operation, calls } = failingTimes([protocolTimeout(), protocolTimeout(), last, protocolTimeout()], "never");
  await assert.rejects(retryOnPuppeteerTimeout(operation, options), (error) => error === last);
  assert.strictEqual(calls.count, 3);
});

test("retryOnPuppeteerTimeout never retries an error that is not a timeout", async () => {
  const { options, sleeps } = recordingOptions(3);
  const fatal = new Error("ENOSPC: no space left on device");
  const { operation, calls } = failingTimes([fatal], "never");
  await assert.rejects(retryOnPuppeteerTimeout(operation, options), (error) => error === fatal);
  assert.strictEqual(calls.count, 1);
  assert.deepStrictEqual(sleeps, []);
});

test("retryOnPuppeteerTimeout with one attempt behaves like the bare call", async () => {
  const { options } = recordingOptions(1);
  const timeout = protocolTimeout();
  const { operation, calls } = failingTimes([timeout], "never");
  await assert.rejects(retryOnPuppeteerTimeout(operation, options), (error) => error === timeout);
  assert.strictEqual(calls.count, 1);
});
