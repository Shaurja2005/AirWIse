import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...collectTsFiles(full));
    else if (full.endsWith('.ts')) out.push(full);
  }
  return out;
}

describe('Codebase hygiene, security & architecture invariants', () => {
  const srcFiles = collectTsFiles('src');

  it('contains no innerHTML, eval, new Function, or console.log in src/', () => {
    for (const file of srcFiles) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/\.innerHTML\b/);
      expect(text, file).not.toMatch(/\beval\s*\(/);
      expect(text, file).not.toMatch(/new\s+Function\s*\(/);
      expect(text, file).not.toMatch(/\bconsole\.log\s*\(/);
    }
  });

  it('contains no TODO, FIXME, @ts-ignore, or hardcoded API key patterns in src/', () => {
    for (const file of srcFiles) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/\bTODO\b|\bFIXME\b/);
      expect(text, file).not.toMatch(/@ts-ignore/);
      expect(text, file).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
      expect(text, file).not.toMatch(/sk-[0-9A-Za-z]{20,}/);
      expect(text, file).not.toMatch(/-----BEGIN [A-Z ]+PRIVATE KEY-----/);
    }
  });

  it('has zero circular dependencies across src/', () => {
    const graph = new Map<string, string[]>();
    for (const file of srcFiles) {
      const abs = resolve(file);
      const text = readFileSync(abs, 'utf8');
      const deps: string[] = [];
      for (const match of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
        const rel = match[1];
        if (!rel) continue;
        const candidate = resolve(dirname(abs), rel.replace(/\.js$/, '.ts'));
        if (existsSync(candidate)) deps.push(candidate);
      }
      graph.set(abs, deps);
    }

    const visiting = new Set<string>();
    const visited = new Set<string>();
    const dfs = (node: string): void => {
      if (visited.has(node)) return;
      if (visiting.has(node)) throw new Error(`Circular dependency involving ${node}`);
      visiting.add(node);
      for (const dep of graph.get(node) ?? []) dfs(dep);
      visiting.delete(node);
      visited.add(node);
    };
    for (const node of graph.keys()) dfs(node);
  });
});
