#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { analyzeSession, renderMarkdownReport } from './analyzer.js';
import { readSessionFile } from './io.js';

const args = process.argv.slice(2);
const command = args[0];

try {
  if (!command || command === '--help' || command === '-h') {
    printHelp();
  } else if (command === 'demo') {
    runReport(demoPath(), parseOptions(args.slice(1)));
  } else if (command === 'report') {
    const input = args[1];
    if (!input) throw new Error('Missing input file. Usage: agent-cost-guard report <file> [--budget 5] [--out report.md]');
    runReport(input, parseOptions(args.slice(2)));
  } else {
    throw new Error(`Unknown command: ${command}`);
  }
} catch (error) {
  console.error(`agent-cost-guard: ${error.message}`);
  process.exitCode = 2;
}

function runReport(input, options) {
  const records = readSessionFile(input);
  const result = analyzeSession(records, { budget: options.budget });
  const markdown = renderMarkdownReport(result);

  printSummary(result);

  if (options.out) {
    fs.writeFileSync(options.out, markdown);
    console.log(`Report written to ${options.out}`);
  } else {
    console.log('');
    console.log(markdown);
  }

  if (result.summary.budgetExceeded) {
    process.exitCode = 1;
  }
}

function printSummary(result) {
  console.log(`Turns: ${result.summary.totalTurns}`);
  console.log(`Estimated cost: $${result.summary.totalCost.toFixed(4)}`);
  console.log(`Findings: ${result.findings.length}`);
  for (const finding of result.findings) {
    console.log(`- [${finding.severity}] ${finding.title}: ${finding.recommendation}`);
  }
}

function parseOptions(values) {
  const options = {};
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (value === '--budget') {
      options.budget = values[index + 1];
      index += 1;
    } else if (value === '--out') {
      options.out = values[index + 1];
      index += 1;
    }
  }
  return options;
}

function demoPath() {
  const dirname = path.dirname(fileURLToPath(import.meta.url));
  return path.join(dirname, '..', 'examples', 'openrouter-cline-demo.jsonl');
}

function printHelp() {
  console.log(`agent-cost-guard

Usage:
  agent-cost-guard demo [--budget 5] [--out report.md]
  agent-cost-guard report <file> [--budget 5] [--out report.md]

Input:
  JSON array/object or JSONL records with model, provider, usage, cost, and optional messages.
`);
}
