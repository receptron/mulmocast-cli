// Puppeteer's own default for `protocolTimeout`; setting it explicitly keeps today's behaviour.
export const DEFAULT_PROTOCOL_TIMEOUT_MS = 180_000;
export const PROTOCOL_TIMEOUT_ENV = "MULMO_PUPPETEER_PROTOCOL_TIMEOUT_MS";

export const SCREENSHOT_ATTEMPTS = 3;
export const SCREENSHOT_RETRY_DELAY_MS = 1000;

// Node's timers hold a signed 32-bit delay; anything larger fires after 1 ms instead.
export const MAX_TIMER_DELAY_MS = 2_147_483_647;

const POSITIVE_INTEGER = /^\d+$/;

export const resolveProtocolTimeoutMs = (raw: string | undefined): number => {
  const trimmed = raw?.trim() ?? "";
  if (!POSITIVE_INTEGER.test(trimmed)) return DEFAULT_PROTOCOL_TIMEOUT_MS;
  const value = Number(trimmed);
  return value > 0 && value <= MAX_TIMER_DELAY_MS ? value : DEFAULT_PROTOCOL_TIMEOUT_MS;
};

// A protocol call that outlives `protocolTimeout` rejects with a ProtocolError whose message says "timed out".
export const isPuppeteerTimeoutError = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false;
  if (error.name === "TimeoutError") return true;
  return error.name === "ProtocolError" && error.message.includes("timed out");
};

export type RetryOptions = {
  attempts: number;
  delayMs: number;
  sleep: (ms: number) => Promise<void>;
  onRetry?: (failedAttempt: number, error: unknown) => void;
};

export const retryOnPuppeteerTimeout = async <T>(operation: () => Promise<T>, options: RetryOptions, attempt: number = 1): Promise<T> => {
  try {
    return await operation();
  } catch (error) {
    if (attempt >= options.attempts || !isPuppeteerTimeoutError(error)) throw error;
    options.onRetry?.(attempt, error);
    await options.sleep(options.delayMs);
    return retryOnPuppeteerTimeout(operation, options, attempt + 1);
  }
};
