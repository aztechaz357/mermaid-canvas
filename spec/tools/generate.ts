/** 使い方: `node spec/tools/generate.ts`（`--check` なら書かずに、古くないかだけを調べる） */
import { execFile } from 'node:child_process';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { requirementsSpec, specification, testSpec, traceabilityMatrix } from './documents.ts';
import {
  allSpecs,
  findProblems,
  type Group,
  readTags,
  type TestCase,
  type TraceData,
} from './trace.ts';

const root = resolve(import.meta.dirname, '../..');
const toPath = (file: string) => relative(root, file).replaceAll('\\', '/');
const read = (file: string) => readFileSync(resolve(root, file), 'utf8');
const find = (pattern: string) =>
  globSync(pattern, { cwd: root })
    .map((f) => f.replaceAll('\\', '/'))
    .sort();

/** テストの道具に一覧を出させる。名前をコードから読み取るより確か。 */
async function list(tool: string, args: readonly string[]): Promise<string> {
  const run = promisify(execFile);
  const bin = resolve(root, 'node_modules', tool);
  const options = { cwd: root, maxBuffer: 64 * 1024 * 1024 };
  return (await run(process.execPath, [bin, ...args], options)).stdout;
}

const idOf = (title: string, pattern: RegExp) => pattern.exec(title)?.[0] ?? '';

/** 出力の前に、道具の知らせが混ざることがある。 */
const parseJson = (text: string, start: RegExp) => JSON.parse(text.slice(text.search(start)));

async function vitestCases(): Promise<TestCase[]> {
  type Item = { name: string; file: string };
  const output = await list('vitest/vitest.mjs', ['list', '--json']);
  const items: Item[] = parseJson(output, /^\[/m);
  const cases = new Map<string, TestCase & { details: string[] }>();
  for (const { name, file: path } of items) {
    const file = toPath(path);
    const at = name.indexOf(' > ');
    const suite = at < 0 ? name : name.slice(0, at);
    const key = `${file} ${suite}`;
    let found = cases.get(key);
    if (!found) {
      const lines = read(file).split(/\r?\n/);
      const line = lines.findIndex((l) => l.startsWith(`describe('${suite}'`)) + 1;
      const tags = readTags(lines.join('\n'), 'verifies').filter((t) => t.line === line);
      const id = idOf(suite, /^(UT|IT|SA)-[A-Z]+(?= )/);
      const title = suite.slice(id.length).trim();
      found = { id, title, file, specs: tags.flatMap((t) => t.specs), details: [] };
      cases.set(key, found);
    }
    found.details.push(at < 0 ? name : name.slice(at + 3));
  }
  return [...cases.values()];
}

async function playwrightCases(config: string): Promise<TestCase[]> {
  type Suite = {
    specs?: { title: string; file: string; line: number }[];
    suites?: Suite[];
  };
  const output = await list('@playwright/test/cli.js', [
    'test',
    '--list',
    '--reporter=json',
    '-c',
    config,
  ]);
  const report: { config: { rootDir: string }; suites: Suite[] } = parseJson(output, /^\{/m);
  const flatten = (s: Suite): NonNullable<Suite['specs']> => [
    ...(s.specs ?? []),
    ...(s.suites ?? []).flatMap(flatten),
  ];
  const cases = new Map<string, TestCase>();
  for (const { title, file: name, line } of report.suites.flatMap(flatten)) {
    const file = toPath(resolve(report.config.rootDir, name));
    const key = `${file}:${line}`;
    // 値を変えて繰り返すテストは、最初の 1 つで代表する
    if (cases.has(key)) continue;
    const id = idOf(title, /^ST-[A-Z]+-\d{2}(?= )/);
    const tags = readTags(read(file), 'verifies').filter((t) => t.line === line);
    const specs = tags.flatMap((t) => t.specs);
    cases.set(key, { id, title: title.slice(id.length).trim(), file, specs });
  }
  return [...cases.values()];
}

async function collect(): Promise<TraceData> {
  const groups = find('spec/usdm/*.yaml').map((file): Group => parse(read(file)));
  const code = [...find('src/**/*.{ts,tsx}'), ...find('spec/tools/*.ts')]
    .filter((file) => !file.endsWith('.test.ts'))
    .flatMap((file) =>
      readTags(read(file), 'trace').map(({ symbol, specs }) => ({ symbol, file, specs })),
    );
  const found = await Promise.all([
    vitestCases(),
    playwrightCases('playwright.config.ts'),
    playwrightCases('playwright.vscode.config.ts'),
  ]);
  const tests = found
    .flat()
    .sort((a, b) => a.id.localeCompare(b.id, 'en') || a.file.localeCompare(b.file, 'en'));
  return { groups, tests, code };
}

const data = await collect();
const problems = findProblems(data);
const isCheck = process.argv.includes('--check');
for (const [name, make] of Object.entries({
  'requirements-spec.md': requirementsSpec,
  'specification.md': specification,
  'test-spec.md': testSpec,
  'traceability-matrix.md': traceabilityMatrix,
})) {
  const file = `spec/generated/${name}`;
  const content = make(data);
  if (!isCheck) writeFileSync(resolve(root, file), content);
  else if (read(file).replaceAll('\r\n', '\n') !== content) {
    problems.push(`${file} が古い。just trace で作り直す`);
  }
}
for (const problem of problems) console.error(problem);
console.log(
  `仕様 ${allSpecs(data.groups).length} 件、テスト ${data.tests.length} 件、問題 ${problems.length} 件`,
);
if (problems.length > 0) process.exitCode = 1;
