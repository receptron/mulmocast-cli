// The translate action sends no model, so @graphai/openai_agent falls back to this one.
export const TRANSLATE_DEFAULT_MODEL = "gpt-4o";

export const TRANSLATE_MODEL_KEY = "LLM_OPENAI_MODEL";

// Only the prefixed name: an unprefixed OPENAI_MODEL is a common variable for other tools,
// and reading it would silently change the model translation uses.
export const resolveTranslateModel = (settings?: Record<string, string>, env?: Record<string, string | undefined>): string | undefined => {
  const configured = (settings?.[TRANSLATE_MODEL_KEY] ?? env?.[TRANSLATE_MODEL_KEY])?.trim();
  return configured ? configured : undefined;
};
