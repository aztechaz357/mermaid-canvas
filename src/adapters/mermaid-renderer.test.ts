import { describe, expect, it } from 'vitest';
import { mermaidRenderer } from './mermaid-renderer.ts';

const chart = (...lines: string[]) => ['flowchart TD', ...lines].join('\n');

// @verifies SPEC-EXPORT-004 SPEC-EXPORT-006
describe('IT-RENDER 本物の Mermaid で描く', () => {
  it('単独で開ける大きさの SVG を返す', async () => {
    const { svg, width, height, notes } = await mermaidRenderer.render(
      chart('A[甲] -->|はい| B{乙}', 'subgraph S [枠]', 'B --> C((丙))', 'end'),
    );
    expect(svg).toMatch(/^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).toContain(` width="${width}" height="${height}"`);
    expect(svg).not.toContain('width="100%"');
    for (const text of ['甲', 'はい', '乙', '枠', '丙']) expect(svg).toContain(text);
    expect(Math.min(width, height)).toBeGreaterThan(50);
    expect(notes).toEqual([]);
  });

  it('動かした位置が反映されないことを知らせる', async () => {
    const { notes } = await mermaidRenderer.render(chart('A@{ x: 400, y: 300 }'));
    expect(notes).toMatchObject([{ ja: '動かした位置は反映されず、自動配置になります' }]);
  });

  it('危険なリンクや HTML を入れない', async () => {
    const { svg, notes } = await mermaidRenderer.render(
      chart('A["<img src=x onerror=alert(1)>"]', 'click A "javascript:alert(1)"'),
    );
    expect(svg).not.toMatch(/<img|<script|href="javascript:|foreignObject/i);
    expect(notes.length).toBeGreaterThan(0);
  });

  it('続けて描いても、同じ結果になる', async () => {
    const source = chart('A --> B');
    const first = await mermaidRenderer.render(source);
    await mermaidRenderer.render(chart('C'));
    expect(await mermaidRenderer.render(source)).toEqual(first);
  });

  it('誤りのある本文では失敗する', async () => {
    await expect(mermaidRenderer.render(chart('A['))).rejects.toThrow();
  });
});

// @verifies SPEC-EXPORT-011
describe('IT-RENDERCOLOR 確認画面の配色', () => {
  it.each([
    chart('subgraph S', 'A -->|はい| B', 'end'),
    'sequenceDiagram\n A->>B: 確認',
    'C4Container\n Person_Ext(a, "利用者")\n System_Boundary(s, "枠") {\n Container(b, "アプリ")\n }',
    'journey\n section 朝\n 準備: 5: A, B',
    'gantt\n section 朝\n 準備 :crit, 2026-01-01, 1d',
  ])('%s の既定色は無彩色になる', async (source) => {
    const { svg } = await mermaidRenderer.render(source);
    const colors = svg.match(/#[0-9a-f]{6}\b/gi) ?? [];
    expect(colors.length).toBeGreaterThan(0);
    expect(colors.filter((color) => !/^#(..)\1\1$/i.test(color))).toEqual([]);
  });
});

// @verifies SPEC-EXPORT-011
describe('IT-PREVIEWTHEME 確認画面のテーマ指定', () => {
  it.each([
    '---\nconfig:\n  theme: forest\n---\nflowchart TD\n A --> B',
    '%%{init: {"theme":"forest"}}%%\nflowchart TD\n A --> B',
  ])('本文でテーマを指定したときは、そのテーマの色で描く', async (source) => {
    const { svg } = await mermaidRenderer.render(source);
    expect(svg).not.toContain('--mermaid-mainBkg,#eeeeee');
    expect(svg).toMatch(/--mermaid-mainBkg,#[0-9a-f]{6}/i);
  });
});
