<p align="center">
  <img src="./docs/assets/agent-cost-guard.svg" width="96" alt="agent-cost-guard logo" />
</p>

<h1 align="center">agent-cost-guard</h1>

<p align="center">
  面向 AI 编码代理会话的本地成本与上下文诊断 CLI。
</p>

<p align="center">
  <a href="./README.md">English</a> | <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://github.com/kxdds/agent-cost-guard/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/kxdds/agent-cost-guard?style=flat-square"></a>
  <a href="https://github.com/kxdds/agent-cost-guard"><img alt="Node.js 20+" src="https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white"></a>
  <a href="https://github.com/kxdds/agent-cost-guard"><img alt="No dependencies" src="https://img.shields.io/badge/dependencies-0-0EA5E9?style=flat-square"></a>
  <a href="https://github.com/kxdds/agent-cost-guard"><img alt="Local first" src="https://img.shields.io/badge/local--first-offline-111827?style=flat-square"></a>
</p>

`agent-cost-guard` 是一个无依赖 Node.js CLI。它读取本地 JSON/JSONL 日志，报告可能导致成本和上下文问题的信号：provider 漂移、prompt cache miss、重复上下文、高价模型小任务、预算超限。

适用场景：你在使用 Cline、OpenRouter、LiteLLM、Claude Code、Codex 或其他 OpenAI-compatible AI 编码流程，希望在本地用确定性规则找出“为什么这次任务突然变贵”。

## 目录

- [快速开始](#快速开始)
- [示例输出](#示例输出)
- [能发现什么](#能发现什么)
- [输入格式](#输入格式)
- [为什么需要它](#为什么需要它)
- [和观测平台的区别](#和观测平台的区别)
- [路线图](#路线图)

## 快速开始

```bash
npm test
node ./src/cli.js demo
node ./src/cli.js report ./examples/openrouter-cline-demo.jsonl --budget 2 --out report.md
```

当估算成本超过 `--budget` 时，命令会以状态码 `1` 退出，因此可以放进 CI 做预算门禁。

## 示例输出

```text
Turns: 2
Estimated cost: $2.5000
Findings: 3
- [high] Provider drift detected: Pin the OpenRouter provider for this task or pass a stable provider.order when your agent supports it.
- [high] Cache miss spike: Keep static instructions and project context at the beginning of the prompt, reduce prefix churn, and verify provider stickiness.
- [medium] Repeated long context block: Move stable project context into a shorter brief, use cache breakpoints where supported, or split task context by phase.
```

仓库内置 fixture 是合成演示数据，用来验证规则能被触发；它不是 provider 账单，也不应被描述成真实节省金额。

## 能发现什么

| 检查 | 信号 | 常见处理 |
|---|---|---|
| Provider drift | 相邻 turn 使用同一模型但落到不同 provider | 固定 provider routing 或保留 `provider.order` |
| Cache miss spike | 长 prompt 突然几乎没有 cached input | 稳定 prompt 前缀和 provider routing |
| Repeated context | 大段上下文在多轮里反复发送 | 缩短项目 brief 或按阶段拆上下文 |
| Model overkill | 小任务使用了高价模型 | 把简单规划、总结、检查路由到便宜模型 |
| Budget exceeded | 估算会话成本超过预算 | CI 失败、拆任务、调整模型路由 |

## 输入格式

CLI 支持 JSON 数组、单个 JSON 对象、包含 `records`/`generations`/`data` 数组的对象，以及 JSONL。

```json
{
  "model": "anthropic/claude-sonnet-4.5",
  "provider": "ProviderA",
  "messages": [{ "role": "system", "content": "large stable context..." }],
  "usage": {
    "prompt_tokens": 12000,
    "completion_tokens": 320,
    "prompt_tokens_details": {
      "cached_tokens": 9800,
      "cache_write_tokens": 0
    }
  },
  "cost": 0.62
}
```

字段别名和更多例子见 [docs/log-format.zh-CN.md](./docs/log-format.zh-CN.md)。

也支持 OpenRouter Generation API 和 Activity 风格记录里的字段，例如 `provider_name`、`model_permaslug`、`tokens_prompt`、`tokens_completion`、`native_tokens_cached`、`total_cost`、`cost_total`。

## 为什么需要它

AI 编码代理的成本经常来自不可见的会话行为：

- 长任务反复发送同一份项目上下文。
- Prompt cache hit 依赖稳定前缀和 provider 支持。
- 聚合平台上的 provider routing 可能让 cached input 变得不可预测。
- 现有 observability 工具更完整，但这个项目只做小而本地的日志取证 CLI。

V1 范围参考的公开信号：

- [OpenRouter prompt caching 文档](https://openrouter.ai/docs/features/prompt-caching) 描述 provider sticky routing 和 cache accounting。
- [OpenAI prompt caching 文档](https://platform.openai.com/docs/guides/prompt-caching/overview) 说明 1024 token 以上自动缓存，并返回 `cached_tokens`。
- [Cline issue #10596](https://github.com/cline/cline/issues/10596) 报告 OpenRouter provider pinning 问题会放大长上下文工作流成本。
- [Langfuse](https://langfuse.com/docs/observability/features/token-and-cost-tracking)、[Helicone](https://docs.helicone.ai/guides)、[LiteLLM](https://docs.litellm.ai/docs/proxy/cost_tracking) 展示了更完整的观测与成本管理生态，本项目定位为补充。

字段别名和 V1 规则依据见 [docs/public-sources.md](./docs/public-sources.md)。

## 和观测平台的区别

| 使用场景 | 用 `agent-cost-guard` | 用观测平台 |
|---|---|---|
| 本地分析导出的 AI 编码日志 | 适合 | 有时适合 |
| 无托管服务的确定性规则 | 适合 | 通常不适合 |
| 生产 tracing 和 dashboard | 不适合 | 适合 |
| 团队 spend analytics 和账单对账 | 不适合 | 适合 |
| 基于 JSONL session 的 CI 预算门禁 | 适合 | 有时适合 |

Provider invoice 才是最终依据。本工具只基于日志做估算和诊断。

## 路线图

- 更多 Cline、OpenRouter、LiteLLM 日志 fixture。
- 带简单图表的 HTML report。
- OpenRouter、Anthropic、OpenAI、Gemini 的 provider-specific 建议包。
- 可选配置文件，支持模型分层和团队预算。
- 便于分享 report 的脱敏工具。

## 许可证

MIT
