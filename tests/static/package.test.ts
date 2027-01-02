import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hasJapanese } from '../../spec/tools/languages.ts';

const read = (file: string) => readFileSync(`extension/${file}`, 'utf8');
const manifest = JSON.parse(read('package.json'));

// @verifies SPEC-ARCH-004 SPEC-ARCH-005
describe('SA-PACKAGE Marketplace に出すもの', () => {
  it('アイコンは、正方形で 128 px 以上の PNG', () => {
    const icon = readFileSync(`extension/${manifest.icon}`);
    expect(icon.subarray(1, 4).toString()).toBe('PNG');
    const [width, height] = [icon.readUInt32BE(16), icon.readUInt32BE(20)];
    expect(width).toBe(height);
    expect(width).toBeGreaterThanOrEqual(128);
  });

  it('旧名の拡張機能と一緒に入れてもぶつからない、別の ID を使う', () => {
    expect(`${manifest.publisher}.${manifest.name}`).toBe('aztechaz357.canvext-for-mermaid');
    expect(manifest.displayName).toBe('Canvext for Mermaid');
    // コマンドの ID が旧名と重なると、両方を入れた VS Code で後から起動した方が止まる
    expect(JSON.stringify(manifest)).not.toMatch(/mermaid-?canvas/i);
  });

  it('旧名から乗り換える人への案内が、両方の言語の説明にある', () => {
    for (const file of ['README.md', 'README.ja.md']) {
      expect(read(file)).toContain('itemName=aztechaz357.mermaid-canvas)');
    }
  });

  it('今の版の変更点が、両方の言語の変更履歴にある', () => {
    for (const file of ['CHANGELOG.md', 'CHANGELOG.ja.md']) {
      expect(read(file)).toContain(`## ${manifest.version}`);
    }
  });

  it('説明の画像は、公開先からも見える場所にあり、ファイルもある', () => {
    const base = 'https://raw.githubusercontent.com/aztechaz357/canvext-for-mermaid/main/';
    for (const file of ['README.md', 'README.ja.md']) {
      const images = [...read(file).matchAll(/!\[[^\]]+\]\(([^)]+)\)/g)].map(([, url = '']) => url);
      expect(images.length).toBeGreaterThan(0);
      for (const url of images) {
        expect(url.startsWith(base), url).toBe(true);
        expect(existsSync(url.slice(base.length)), url).toBe(true);
      }
    }
  });

  it('探すための語と、問い合わせ先がある', () => {
    expect(manifest.keywords).toContain('mermaid');
    expect(manifest.bugs.url).toMatch(/\/issues$/);
    expect(hasJapanese(read('README.md') + read('CHANGELOG.md'))).toBe(false);
  });

  it('MIT ライセンスの文が、リポジトリと配るファイルの両方にある', () => {
    const license = read('LICENSE');
    expect(license).toMatch(/^MIT License\n\nCopyright \(c\) \d{4} aztechaz357\n/);
    expect(readFileSync('LICENSE', 'utf8')).toBe(license);
    expect(manifest.license).toBe('MIT');
    expect(manifest.files).toContain('LICENSE');
  });

  it('配るファイルに、変更履歴とアイコンと日本語の文言を含める', () => {
    expect(manifest.files).toEqual(
      expect.arrayContaining(['dist', 'CHANGELOG.md', manifest.icon, 'package.nls.ja.json']),
    );
  });

  it('ボタンのアイコンは、明るいテーマと暗いテーマの分があり、配るファイルに入る', () => {
    const icons = manifest.contributes.commands.flatMap((command: { icon?: object }) =>
      command.icon ? [command.icon] : [],
    );
    expect(icons).toHaveLength(2);
    for (const { light, dark } of icons) {
      expect(light).not.toBe(dark);
      for (const file of [light, dark]) {
        expect(existsSync(`extension/${file}`), file).toBe(true);
        expect(manifest.files).toContain(file.split('/')[0]);
      }
    }
  });
});
