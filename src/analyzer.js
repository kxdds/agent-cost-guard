import crypto from 'node:crypto';

const LONG_PROMPT_TOKENS = 1024;
const LOW_CACHE_RATIO = 0.1;
const HIGH_CACHE_RATIO = 0.5;
const REPEATED_TEXT_MIN_CHARS = 1200;

export function analyzeSession(rawRecords, options = {}) {
  const turns = rawRecords.map(normalizeTurn);
  const findings = [];

  for (let index = 1; index < turns.length; index += 1) {
    const previous = turns[index - 1];
    const current = turns[index];

    if (previous.model && current.model === previous.model && previous.provider && current.provider && previous.provider !== current.provider) {
      findings.push({
        ruleId: 'provider-drift',
        severity: 'high',
        turn: current.turn,
        title: 'Provider drift detected',
        detail: `${current.model} moved from ${previous.provider} to ${current.provider} between adjacent turns.`,
        recommendation: 'Pin the OpenRouter provider for this task or pass a stable provider.order when your agent supports it.'
      });
    }

    if (
      current.promptTokens >= LONG_PROMPT_TOKENS &&
      current.cacheRatio <= LOW_CACHE_RATIO &&
      (previous.cacheRatio >= HIGH_CACHE_RATIO || current.cacheWriteTokens > current.promptTokens * 0.5 || current.cachedTokens === 0)
    ) {
      findings.push({
        ruleId: 'cache-miss-spike',
        severity: 'high',
        turn: current.turn,
        title: 'Cache miss spike',
        detail: `Turn ${current.turn} sent ${current.promptTokens} prompt tokens with ${current.cachedTokens} cached tokens.`,
        recommendation: 'Keep static instructions and project context at the beginning of the prompt, reduce prefix churn, and verify provider stickiness.'
      });
    }
  }

  detectRepeatedContext(turns, findings);
  detectModelOverkill(turns, findings);

  const totalCost = roundMoney(turns.reduce((sum, turn) => sum + turn.cost, 0));
  const budget = parseBudget(options.budget);

  if (budget !== null && totalCost > budget) {
    findings.push({
      ruleId: 'budget-exceeded',
      severity: 'high',
      turn: null,
      title: 'Budget exceeded',
      detail: `Estimated session cost ${formatUsd(totalCost)} is above budget ${formatUsd(budget)}.`,
      recommendation: 'Fail this run in CI, split the task, or route low-risk turns to a cheaper model.'
    });
  }

  return {
    summary: {
      totalTurns: turns.length,
      totalPromptTokens: turns.reduce((sum, turn) => sum + turn.promptTokens, 0),
      totalCompletionTokens: turns.reduce((sum, turn) => sum + turn.completionTokens, 0),
      totalCachedTokens: turns.reduce((sum, turn) => sum + turn.cachedTokens, 0),
      totalCacheWriteTokens: turns.reduce((sum, turn) => sum + turn.cacheWriteTokens, 0),
      totalCost,
      budget,
      budgetExceeded: budget !== null && totalCost > budget
    },
    turns,
    findings
  };
}

export function renderMarkdownReport(result) {
  const { summary, turns, findings } = result;
  const lines = [
    '# Agent Cost Guard Report',
    '',
    '## Summary',
    '',
    `- Turns: ${summary.totalTurns}`,
    `- Prompt tokens: ${summary.totalPromptTokens}`,
    `- Completion tokens: ${summary.totalCompletionTokens}`,
    `- Cached tokens: ${summary.totalCachedTokens}`,
    `- Cache write tokens: ${summary.totalCacheWriteTokens}`,
    `- Estimated cost: ${formatUsd(summary.totalCost)}`,
    summary.budget === null ? null : `- Budget: ${formatUsd(summary.budget)} (${summary.budgetExceeded ? 'exceeded' : 'within budget'})`,
    '',
    '## Findings',
    ''
  ].filter(Boolean);

  if (findings.length === 0) {
    lines.push('No high-signal cost or context issues were detected.');
  } else {
    for (const finding of findings) {
      lines.push(`### ${finding.severity.toUpperCase()}: ${finding.title}`);
      lines.push('');
      lines.push(`- Rule: \`${finding.ruleId}\``);
      if (finding.turn !== null && finding.turn !== undefined) lines.push(`- Turn: ${finding.turn}`);
      lines.push(`- Detail: ${finding.detail}`);
      lines.push(`- Recommendation: ${finding.recommendation}`);
      lines.push('');
    }
  }

  lines.push('## Turn Details');
  lines.push('');
  lines.push('| Turn | Model | Provider | Prompt | Cached | Cache write | Completion | Cost |');
  lines.push('|---:|---|---|---:|---:|---:|---:|---:|');

  for (const turn of turns) {
    lines.push(
      `| ${turn.turn} | ${escapeTable(turn.model || 'unknown')} | ${escapeTable(turn.provider || 'unknown')} | ${turn.promptTokens} | ${turn.cachedTokens} | ${turn.cacheWriteTokens} | ${turn.completionTokens} | ${formatUsd(turn.cost)} |`
    );
  }

  lines.push('');
  lines.push('## Not a billing system');
  lines.push('');
  lines.push('This report estimates and diagnoses cost behavior from local logs. Treat your provider invoice as the source of truth.');

  return `${lines.join('\n')}\n`;
}

function normalizeTurn(record, index) {
  const source = record.data && typeof record.data === 'object' && !Array.isArray(record.data) ? { ...record.data, rawEnvelope: record } : record;
  const usage = objectFrom(source.usage) ?? objectFrom(source.response?.usage) ?? objectFrom(source.generation?.usage) ?? {};
  const promptDetails = usage.prompt_tokens_details ?? usage.input_tokens_details ?? {};
  const cost = Number(source.cost ?? source.total_cost ?? source.cost_total ?? usage.cost ?? source.response?.cost ?? source.generation?.cost ?? usage.cost_details?.total_cost ?? 0) || 0;
  const promptTokens = numberFrom(usage.prompt_tokens, usage.input_tokens, usage.input, source.prompt_tokens, source.tokens_prompt, source.native_tokens_prompt);
  const cachedTokens = numberFrom(promptDetails.cached_tokens, promptDetails.cache_read_tokens, usage.cached_tokens, usage.cache_read_input_tokens, source.native_tokens_cached, source.tokens_cached);

  return {
    raw: record,
    turn: Number(source.turn ?? source.turn_id ?? index + 1),
    model: source.model ?? source.model_permaslug ?? source.request?.model ?? source.response?.model ?? source.generation?.model ?? null,
    provider: source.provider ?? source.provider_name ?? source.response?.provider ?? source.generation?.provider ?? source.extra?.provider ?? null,
    promptTokens,
    completionTokens: numberFrom(usage.completion_tokens, usage.output_tokens, usage.output, source.completion_tokens, source.tokens_completion, source.native_tokens_completion),
    cachedTokens,
    cacheWriteTokens: numberFrom(promptDetails.cache_write_tokens, promptDetails.cache_creation_input_tokens, usage.cache_write_tokens, usage.cache_creation_input_tokens),
    cacheRatio: promptTokens > 0 ? cachedTokens / promptTokens : 0,
    cost: roundMoney(cost),
    textFingerprints: extractTextFingerprints(record)
  };
}

function detectRepeatedContext(turns, findings) {
  const seen = new Map();

  for (const turn of turns) {
    for (const fingerprint of turn.textFingerprints) {
      const previous = seen.get(fingerprint.hash);
      if (previous && previous.turn !== turn.turn) {
        findings.push({
          ruleId: 'repeated-context',
          severity: 'medium',
          turn: turn.turn,
          title: 'Repeated long context block',
          detail: `A ${fingerprint.length}-character context block appears again from turn ${previous.turn}.`,
          recommendation: 'Move stable project context into a shorter brief, use cache breakpoints where supported, or split task context by phase.'
        });
        return;
      }
      seen.set(fingerprint.hash, { turn: turn.turn });
    }
  }
}

function detectModelOverkill(turns, findings) {
  for (const turn of turns) {
    const model = (turn.model ?? '').toLowerCase();
    const smallTurn = turn.promptTokens + turn.completionTokens > 0 && turn.promptTokens + turn.completionTokens < 2000;
    const premiumModel = model.includes('opus') || model.includes('gpt-5') || model.includes('o3') || model.includes('max');

    if (premiumModel && smallTurn) {
      findings.push({
        ruleId: 'model-overkill',
        severity: 'low',
        turn: turn.turn,
        title: 'Premium model on a small turn',
        detail: `${turn.model} handled a ${turn.promptTokens + turn.completionTokens}-token turn.`,
        recommendation: 'Consider routing planning, summarization, or low-risk checks to a cheaper model.'
      });
    }
  }
}

function extractTextFingerprints(record) {
  const texts = [];
  collectText(record.messages, texts);
  collectText(record.request?.messages, texts);
  collectText(record.input?.messages, texts);

  return texts
    .map((text) => normalizeText(text))
    .filter((text) => text.length >= REPEATED_TEXT_MIN_CHARS)
    .map((text) => ({
      hash: crypto.createHash('sha256').update(text.slice(0, 8000)).digest('hex'),
      length: text.length
    }));
}

function collectText(value, texts) {
  if (!value) return;
  if (typeof value === 'string') {
    texts.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectText(item, texts);
    return;
  }
  if (typeof value === 'object') {
    if (typeof value.content === 'string') texts.push(value.content);
    else collectText(value.content, texts);
    if (typeof value.text === 'string') texts.push(value.text);
  }
}

function numberFrom(...values) {
  for (const value of values) {
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  return 0;
}

function objectFrom(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function normalizeText(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function parseBudget(value) {
  if (value === undefined || value === null || value === '') return null;
  const budget = Number(value);
  return Number.isFinite(budget) ? budget : null;
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 1_000_000) / 1_000_000;
}

function formatUsd(value) {
  return `$${Number(value).toFixed(4)}`;
}

function escapeTable(value) {
  return String(value).replaceAll('|', '\\|');
}
