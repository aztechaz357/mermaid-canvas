/** リポジトリのファイルを探して読む。文書の生成と、サイトの組み立ての両方で使う。 */
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Implementation, readTags } from './trace.ts';

export const root = resolve(import.meta.dirname, '../..');
export const read = (file: string) => readFileSync(resolve(root, file), 'utf8');
export const find = (pattern: string) =>
  globSync(pattern, { cwd: root })
    .map((f) => f.replaceAll('\\', '/'))
    .sort();

/** `// @trace` の印の付いた宣言と、その行。 */
export const readImplementations = (): (Implementation & { readonly line: number })[] =>
  ['src/**/*.{ts,tsx}', 'spec/tools/*.ts']
    .flatMap(find)
    .filter((file) => !file.endsWith('.test.ts'))
    .flatMap((file) => readTags(read(file), 'trace').map((tag) => ({ ...tag, file })));
