# Declare the imported packages (#1700)

`mulmocast` imports `openai` in its image and speech agents, and the types of `google-gax`, but `package.json` declares neither. They arrive only through `@graphai/openai_agent` and `@google-cloud/text-to-speech`.

They are declared in the ranges that the lockfile already resolves, so no installed version changes here.
