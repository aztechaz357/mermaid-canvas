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
