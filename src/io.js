import fs from 'node:fs';

export function readSessionFile(path) {
  const text = fs.readFileSync(path, 'utf8');
  const trimmed = text.trim();

  if (!trimmed) return [];
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
      if (Array.isArray(parsed.records)) return parsed.records;
      if (Array.isArray(parsed.generations)) return parsed.generations;
      if (Array.isArray(parsed.data)) return parsed.data;
      return [parsed];
    } catch (error) {
      if (!trimmed.includes('\n')) throw error;
    }
  }

  return trimmed
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}
