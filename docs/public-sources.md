# Public Sources Behind V1

This project does not ship private research notes or user logs. V1 field aliases and rules are based on public documentation and public issue/community signals.

## OpenRouter

- [OpenRouter API reference](https://openrouter.ai/docs/api/reference/overview) documents `usage.prompt_tokens`, `usage.completion_tokens`, and `usage.prompt_tokens_details.cached_tokens` / `cache_write_tokens` in responses.
- [OpenRouter Generation API](https://openrouter.ai/docs/api/api-reference/generations/get-generation) documents metadata fields such as `provider_name`, `tokens_prompt`, `tokens_completion`, `native_tokens_cached`, `total_cost`, and `usage`.
- [OpenRouter prompt caching docs](https://openrouter.ai/docs/features/prompt-caching) describe inspecting cache usage from the Activity page or `/api/v1/generation`, and explain provider sticky routing for cache-aware follow-up requests.
- Public OpenRouter community examples commonly refer to Activity-style fields such as `model_permaslug`, `provider_name`, `tokens_prompt`, `tokens_completion`, `cost_total`, and `generation_time_ms`.

## Cline + OpenRouter

- [Cline issue #10596](https://github.com/cline/cline/issues/10596) reports that missing OpenRouter provider pinning can route sequential turns to different providers, causing provider-local cache misses and higher long-context costs.
- That issue is the main public signal behind the `provider-drift` and `cache-miss-spike` V1 checks.

## LiteLLM And Observability Tools

- [LiteLLM cost tracking](https://docs.litellm.ai/docs/proxy/cost_tracking) and logging docs describe token, cost, model, key, team, and spend tracking for proxy deployments.
- [Langfuse](https://langfuse.com/docs/observability/features/token-and-cost-tracking) and [Helicone](https://docs.helicone.ai/guides) document broader token and cost observability workflows. `agent-cost-guard` is intentionally narrower: a local CLI for offline diagnosis from logs.

## Practical Implication

The bundled fixture is synthetic. It exists to exercise rules deterministically. Real user logs should be redacted before sharing, and provider invoices remain the source of truth for billing.
