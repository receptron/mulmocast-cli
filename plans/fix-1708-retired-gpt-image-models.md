# Stop offering retired OpenAI image models (#1708)

OpenAI has shut down `gpt-image-1`, `gpt-image-1-mini` and `gpt-image-1.5`, and shuts down `gpt-image-2` on 2027-02-10. Azure keeps some of them longer.

1. `gptImages` holds only the offered models. OpenRouter's list drops `openai/gpt-image-2`.
2. `isGptImageModel` decides size, `background`, `moderation` and `quality` from the name, so an Azure deployment of a model that is no longer offered gets the same request as before.
3. `buildDeprecatedModelMessage` also covers the three models OpenAI has shut down, but only when the client resolves to OpenAI's own API. The client's URL is used because the SDK also reads `OPENAI_BASE_URL` from the environment.
4. `gpt-image-2` is not rejected: it still works until the shutdown date.
5. Prices stay, for Azure and for scripts that still name `gpt-image-2`.
6. Sample, test scripts and the beta docs move to the 2.5 models. The Azure scripts and guide are unchanged.

Not included: offering `gpt-image-2.6-*`, which needs a check against the real API.
