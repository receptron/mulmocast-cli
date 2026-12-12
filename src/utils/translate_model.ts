// The translate action sends no model, so @graphai/openai_agent falls back to this one.
export const TRANSLATE_DEFAULT_MODEL = "gpt-4o";

export const TRANSLATE_MODEL_KEY = "LLM_OPENAI_MODEL";

// Only the prefixed name: an unprefixed OPENAI_MODEL is a common variable for other tools,
// and reading it would silently change the model translation uses.
export const usableTranslateModel = (value?: string): string | undefined => value?.trim() || undefined;

// A blank setting counts as unset, so it does not hide the environment's value.
export const resolveTranslateModel = (settings?: Record<string, string>, env?: Record<string, string | undefined>): string | undefined =>
  usableTranslateModel(settings?.[TRANSLATE_MODEL_KEY]) ?? usableTranslateModel(env?.[TRANSLATE_MODEL_KEY]);
