# 日志格式

`agent-cost-guard` 读取本地 JSON 或 JSONL 记录。每条记录会被当成一次模型 turn。

## 支持的外层结构

- JSON 数组：`[{...}, {...}]`
- 单个 JSON 对象：`{...}`
- 包含 records 的对象：`{ "records": [...] }`
- 包含 generations 的对象：`{ "generations": [...] }`
- 包含 data 的对象：`{ "data": [...] }`
- JSONL：每行一个 JSON 对象

## 支持字段

| 字段 | 推荐路径 | 也支持 |
|---|---|---|
| 模型 | `model` | `request.model`, `response.model`, `generation.model` |
| Provider | `provider` | `provider_name`, `response.provider`, `generation.provider`, `extra.provider` |
| Prompt tokens | `usage.prompt_tokens` | `usage.input_tokens`, `usage.input`, `prompt_tokens`, `tokens_prompt`, `native_tokens_prompt` |
| Completion tokens | `usage.completion_tokens` | `usage.output_tokens`, `usage.output`, `completion_tokens`, `tokens_completion`, `native_tokens_completion` |
| Cached tokens | `usage.prompt_tokens_details.cached_tokens` | `usage.prompt_tokens_details.cache_read_tokens`, `usage.cached_tokens`, `usage.cache_read_input_tokens`, `native_tokens_cached`, `tokens_cached` |
| Cache write tokens | `usage.prompt_tokens_details.cache_write_tokens` | `usage.prompt_tokens_details.cache_creation_input_tokens`, `usage.cache_write_tokens`, `usage.cache_creation_input_tokens` |
| Cost | `cost` | `total_cost`, `cost_total`, `usage.cost`, `response.cost`, `generation.cost`, `usage.cost_details.total_cost` |
| 上下文文本 | `messages[].content` | `request.messages`, `input.messages`, 嵌套的 `content` 或 `text` |

OpenRouter `/api/v1/generation` 返回的 `{ "data": { ... } }` 可以直接作为记录传入。OpenRouter Activity 风格的行也可以直接传入，常见字段包括 `model_permaslug`、`provider_name`、`tokens_prompt`、`tokens_completion`、`cost_total`。

## 最小例子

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

## OpenRouter Generation 例子

```json
{
  "data": {
    "model": "anthropic/claude-sonnet-4.5",
    "provider_name": "ProviderA",
    "tokens_prompt": 12000,
    "tokens_completion": 320,
    "native_tokens_cached": 9800,
    "total_cost": 0.62
  }
}
```

## 注意事项

- 成本值来自日志估算，不是账单。Provider invoice 才是最终依据。
- CLI 不会上传日志。
- 分享 report 或 fixture 前请先脱敏。
- 重复上下文检测需要 message 文本，仅 token 计数不够。
