import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

type Case = [layerFile: string, specifier: string];

const forbidden: Case[] = [
  ['src/domain', '../application/y.ts'],
  ['src/domain', '../adapters/y.ts'],
  ['src/domain', '../ui/y.ts'],
  ['src/domain', 'react'],
  ['src/domain', '@mermaid-js/diagram-flowchart/language'],
  ['src/application', '../adapters/y.ts'],
  ['src/application', '../ui/y.ts'],
  ['src/application', 'some-new-package'],
  ['src/adapters', '../ui/y.ts'],
  ['src/adapters', 'react'],
  ['src/ui', '../adapters/y.ts'],
  ['src/ui', 'mermaid'],
  ['src/ui', '@mermaid-js/core/layout'],
];

const allowed: Case[] = [
  ['src/domain', './y.ts'],
  ['src/application', '../domain/y.ts'],
  ['src/application', './y.ts'],
  ['src/adapters', '../application/y.ts'],
  ['src/adapters', '../domain/y.ts'],
  ['src/adapters', '@mermaid-js/diagram-flowchart/language'],
  ['src/ui', '../application/y.ts'],
  ['src/ui', 'react'],
  ['src', './adapters/y.ts'],
];

const all = [...forbidden, ...allowed];
const fileOf = ([dir, specifier]: Case) =>
  `${dir}/case${all.findIndex(([d, s]) => d === dir && s === specifier)}.ts`;

// @verifies SPEC-ARCH-001
describe('SA-LAYER 層の依存の向き', () => {
  let root = '';
  let violations = '';

  // 実際の設定を一時フォルダに写し、すべての例を 1 回の実行で調べる
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'layers-'));
    const config = JSON.parse(readFileSync('biome.json', 'utf8'));
    delete config.$schema;
    delete config.vcs;
    writeFileSync(join(root, 'biome.json'), JSON.stringify(config));
    for (const c of all) {
      const file = join(root, fileOf(c));
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `import { m } from '${c[1]}';\n\nexport const x = m;\n`);
    }
    const bin = resolve('node_modules/@biomejs/biome/bin/biome');
    const args = [bin, 'lint', '--only=style/noRestrictedImports', '--reporter=github', '.'];
    const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
    violations = (result.stdout + result.stderr).replaceAll('\\', '/');
  }, 30_000);

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const isReported = (c: Case) =>
    violations.split('\n').some((l) => l.includes('noRestrictedImports') && l.includes(fileOf(c)));

  it.each(forbidden)('%s から %s は使えない', (...c) => {
    expect(isReported(c)).toBe(true);
  });

  it.each(allowed)('%s から %s は使える', (...c) => {
    expect(isReported(c)).toBe(false);
  });
});
