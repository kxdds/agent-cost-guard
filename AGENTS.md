# AGENTS.md

## Project

`agent-cost-guard` is a no-dependency Node.js CLI. It analyzes local AI coding agent logs and reports likely cost/context issues.

## Commands

```bash
npm test
node ./src/cli.js demo
node ./src/cli.js report ./examples/openrouter-cline-demo.jsonl --budget 2 --out report.md
```

## Development Notes

- Keep V1 offline and local-first.
- Prefer deterministic rules over LLM judging.
- Cost values are estimates from logs. Do not phrase output as an invoice or guaranteed savings.
- Add tests before behavior changes.
- Avoid dependencies unless they clearly improve the CLI or report format.

## Log Fixture Format

Fixtures may be JSONL or JSON arrays. Include `model`, `provider`, `usage.prompt_tokens`, `usage.completion_tokens`, optional `usage.prompt_tokens_details.cached_tokens`, optional `usage.prompt_tokens_details.cache_write_tokens`, optional `cost`, and optional `messages`.
