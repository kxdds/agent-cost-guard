import test from 'node:test';
import assert from 'node:assert/strict';

import { analyzeSession, renderMarkdownReport } from '../src/analyzer.js';

test('detects provider drift for consecutive requests using the same model', () => {
  const result = analyzeSession([
    {
      model: 'anthropic/claude-sonnet-4.5',
      provider: 'ProviderA',
      usage: { prompt_tokens: 12000, completion_tokens: 300, prompt_tokens_details: { cached_tokens: 9000 } },
      cost: 0.6
    },
    {
      model: 'anthropic/claude-sonnet-4.5',
      provider: 'ProviderB',
      usage: { prompt_tokens: 12500, completion_tokens: 320, prompt_tokens_details: { cached_tokens: 0 } },
      cost: 1.9
    }
  ]);

  assert.equal(result.summary.totalTurns, 2);
  assert.equal(result.summary.totalCost, 2.5);
  assert.ok(result.findings.some((finding) => finding.ruleId === 'provider-drift'));
  assert.ok(result.findings.some((finding) => finding.ruleId === 'cache-miss-spike'));
});

test('detects repeated long context blocks across turns', () => {
  const repeatedContext = 'Project roadmap '.repeat(500);
  const result = analyzeSession([
    {
      model: 'openai/gpt-5.1',
      provider: 'openai',
      messages: [
        { role: 'system', content: repeatedContext },
        { role: 'user', content: 'Implement task A' }
      ],
      usage: { prompt_tokens: 6000, completion_tokens: 100, prompt_tokens_details: { cached_tokens: 0 } },
      cost: 0.4
    },
    {
      model: 'openai/gpt-5.1',
      provider: 'openai',
      messages: [
        { role: 'system', content: repeatedContext },
        { role: 'user', content: 'Implement task B' }
      ],
      usage: { prompt_tokens: 6100, completion_tokens: 120, prompt_tokens_details: { cached_tokens: 0 } },
      cost: 0.42
    }
  ]);

  assert.ok(result.findings.some((finding) => finding.ruleId === 'repeated-context'));
});

test('returns a nonzero budget status when session cost exceeds budget', () => {
  const result = analyzeSession(
    [
      { model: 'qwen/qwen3-coder-plus', provider: 'Alibaba', usage: { prompt_tokens: 2000, completion_tokens: 500 }, cost: 1.25 },
      { model: 'qwen/qwen3-coder-plus', provider: 'Alibaba', usage: { prompt_tokens: 2000, completion_tokens: 500 }, cost: 1.25 }
    ],
    { budget: 2 }
  );

  assert.equal(result.summary.budgetExceeded, true);
  assert.ok(result.findings.some((finding) => finding.ruleId === 'budget-exceeded'));
});

test('renders actionable markdown report sections', () => {
  const result = analyzeSession([
    { model: 'openai/gpt-5.1', provider: 'openai', usage: { prompt_tokens: 1500, completion_tokens: 100 }, cost: 0.5 }
  ]);
  const markdown = renderMarkdownReport(result);

  assert.match(markdown, /# Agent Cost Guard Report/);
  assert.match(markdown, /## Summary/);
  assert.match(markdown, /## Findings/);
  assert.match(markdown, /Not a billing system/);
});
