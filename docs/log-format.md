# Log Format

`agent-cost-guard` reads local JSON or JSONL records. Each record is treated as one model turn.

## Supported Containers

- JSON array: `[{...}, {...}]`
- Single JSON object: `{...}`
- Object with records: `{ "records": [...] }`
- Object with generations: `{ "generations": [...] }`
- Object with data: `{ "data": [...] }`
- JSONL: one JSON object per line

## Supported Fields

| Field | Preferred path | Also accepted |
|---|---|---|
| Model | `model` | `request.model`, `response.model`, `generation.model` |
| Provider | `provider` | `provider_name`, `response.provider`, `generation.provider`, `extra.provider` |
| Prompt tokens | `usage.prompt_tokens` | `usage.input_tokens`, `usage.input`, `prompt_tokens` |
| Completion tokens | `usage.completion_tokens` | `usage.output_tokens`, `usage.output`, `completion_tokens` |
| Cached tokens | `usage.prompt_tokens_details.cached_tokens` | `usage.prompt_tokens_details.cache_read_tokens`, `usage.cached_tokens`, `usage.cache_read_input_tokens` |
| Cache write tokens | `usage.prompt_tokens_details.cache_write_tokens` | `usage.prompt_tokens_details.cache_creation_input_tokens`, `usage.cache_write_tokens`, `usage.cache_creation_input_tokens` |
| Cost | `cost` | `usage.cost`, `response.cost`, `generation.cost`, `usage.cost_details.total_cost` |
| Text context | `messages[].content` | `request.messages`, `input.messages`, nested `content` or `text` values |

## Minimal Example

```json
[
  {
    "model": "anthropic/claude-sonnet-4.5",
    "provider": "ProviderA",
    "usage": {
      "prompt_tokens": 12000,
      "completion_tokens": 320,
      "prompt_tokens_details": {
        "cached_tokens": 9800
      }
    },
    "cost": 0.62
  }
]
```

## Notes

- Cost values are estimates from logs. Treat your provider invoice as the source of truth.
- The CLI does not upload logs.
- Redact secrets before sharing reports or fixtures.
- Repeated context detection needs message text, not only token counts.
