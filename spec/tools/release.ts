/** 使い方: `node spec/tools/release.ts v0.2.0`。公開してよい版かを確かめ、変更点を標準出力に出す。 */
import { readFileSync } from 'node:fs';

/** `## 版` の見出しの下から、次の版の見出しの前まで */
function sectionOf(changelog: string, version: string): string {
  const lines = changelog.split(/\r?\n/);
  const start = lines.indexOf(`## ${version}`);
  if (start < 0) return '';
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## '));
  return rest
    .slice(0, end < 0 ? undefined : end)
    .join('\n')
    .trim();
}

// @trace SPEC-ARCH-007
/** タグ・版の番号・全部の変更履歴がそろっていれば、はじめの変更履歴の、その版の変更点を返す。 */
export function releaseNotes(
  tag: string,
  version: string,
  changelogs: Readonly<Record<string, string>>,
): string {
  if (tag !== `v${version}`) {
    throw new Error(`タグ ${tag} が、拡張機能の版と違う。正しいタグは v${version}`);
  }
  const sections = Object.entries(changelogs).map(([file, changelog]) => {
    const section = sectionOf(changelog, version);
    if (!section) throw new Error(`${file} に、${version} の変更点がない`);
    return section;
  });
  return `${sections[0]}\n`;
}

if (import.meta.main) {
  const read = (file: string) => readFileSync(`extension/${file}`, 'utf8');
  const files = ['CHANGELOG.md', 'CHANGELOG.ja.md'];
  process.stdout.write(
    releaseNotes(
      process.argv[2] ?? '',
      JSON.parse(read('package.json')).version,
      Object.fromEntries(files.map((file) => [file, read(file)])),
    ),
  );
}
