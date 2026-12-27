import { describe, expect, it } from 'vitest';
import { mermaidParser } from '../adapters/mermaid-parser.ts';
import { mermaidRenderer } from '../adapters/mermaid-renderer.ts';
import { toSvg } from './diagram-svg.ts';
import { rectColor } from './sequence-frame-shape.ts';
import { activationDepthAt, layoutSequence, messagePlaceAt, selfPull } from './sequence-layout.ts';
import { NUMBER_RADIUS, numberFont } from './sequence-number.ts';

const layoutOf = (...lines: string[]) => {
  const { graph } = mermaidParser.parse(`sequenceDiagram\n${lines.join('\n')}\n`);
  const sizes = {
    nodes: new Map(graph.nodes.map((n) => [n.id, { width: 80, height: 40 }])),
    frameTitles: new Map(
      (graph.sequence?.statements ?? []).flatMap(({ key, frame }) =>
        key && frame?.title ? [[key, { width: frame.title.length * 10, height: 16 }] as const] : [],
      ),
    ),
    edgeLabels: new Map(
      graph.edges
        .filter((e) => e.label)
        .map((e) => [e.id, { width: e.label.length * 10, height: 24 }]),
    ),
  };
  return { graph, sizes, layout: layoutSequence(graph, sizes) };
};

// @verifies SPEC-SEQ-014
describe('UT-SQCOLOR シーケンス図の参加者の色', () => {
  const colors = (svg: string) =>
    Array.from(svg.matchAll(/fill="(#[0-9a-f]{6})" stroke="(#[0-9a-f]{6})"/gi), (m) =>
      m.slice(1, 3),
    );

  async function render(lines: string[]) {
    const { graph, layout, sizes } = layoutOf(...lines);
    const { svg } = await mermaidRenderer.render(`sequenceDiagram\n${lines.join('\n')}`);
    return {
      real: svg,
      exported: toSvg(graph, layout, { fontFamily: 'x', edgeLabels: sizes.edgeLabels }).svg,
    };
  }

  it('箱・人・データベースの塗りと線が、色が一巡した後も本物の Mermaid と同じになる', async () => {
    const { real, exported } = await render([
      'participant A',
      'actor B',
      'participant C@{ "type": "database" }',
      ...Array.from({ length: 10 }, (_, i) => `participant P${i}`),
      'A->>B: 1',
    ]);
    const expected = colors(
      real.match(/<g class="(?:actor-man )?actor-top"[^>]*><[^>]+>/g)?.join('') ?? '',
    );
    expect(expected).toHaveLength(13);
    expect(colors(exported)).toEqual(expected);
  });

  it('入れ子と明示的な活性の帯の色が本物の Mermaid と同じになる', async () => {
    const { real, exported } = await render([
      'participant A',
      'actor B',
      'A->>+B: 1',
      'B->>+B: 2',
      'B-->>-B: 3',
      'activate A',
      'B-->>-A: 4',
      'deactivate A',
    ]);
    const expected = colors(real.match(/<rect class="activation\d+"[^>]*>/g)?.join('') ?? '');
    expect(expected).toHaveLength(3);
    expect(colors(exported.match(/<rect [^>]*width="10"[^>]*>/g)?.join('') ?? '')).toEqual(
      expected,
    );
  });
});

// @verifies SPEC-SEQ-002
describe('UT-SQLAYOUT シーケンス図の配置', () => {
  const { graph, sizes, layout } = layoutOf(
    'A->>B: 1',
    `A->>C: ${'長'.repeat(40)}`,
    `B->>B: ${'自'.repeat(20)}`,
    'C-->>A:',
  );
  const boxes = [...layout.nodes.values()];
  const routes = [...layout.edges.values()];

  it('参加者を左から順に、重ねずに並べる', () => {
    expect([...layout.nodes.keys()]).toEqual(['A', 'B', 'C']);
    expect(new Set(boxes.map((b) => b.y + b.height)).size).toBe(1);
    boxes.slice(1).forEach((b, i) => {
      expect(b.x).toBeGreaterThan((boxes[i]?.x ?? 0) + 80);
    });
  });

  it('メッセージを上から順に、文字が重ならないように並べる', () => {
    const rows = graph.edges.map((e) => {
      const route = layout.edges.get(e.id);
      const ys = (route?.points ?? []).map((p) => p.y);
      const half = (sizes.edgeLabels.get(e.id)?.height ?? 0) / 2;
      const label = route?.labelCenter
        ? [route.labelCenter.y - half, route.labelCenter.y + half]
        : [];
      return { top: Math.min(...ys, ...label), bottom: Math.max(...ys, ...label) };
    });
    expect(rows[0]?.top).toBeGreaterThan(40);
    rows.slice(1).forEach((r, i) => {
      expect(r.top).toBeGreaterThan(rows[i]?.bottom ?? 0);
    });
  });

  it('長い文字は、両端の線の間に収まる', () => {
    const points = routes[1]?.points ?? [];
    expect((points.at(-1)?.x ?? 0) - (points[0]?.x ?? 0)).toBeGreaterThan(400);
    // 自分へのメッセージの文字は、次の参加者の線にかからない
    const right = (routes[2]?.labelCenter?.x ?? 0) + 100;
    expect(right).toBeLessThan((boxes[2]?.x ?? 0) + 40);
  });

  it('SVG に、縦の線と、線の種類を描く', () => {
    const { svg } = toSvg(graph, layout, { fontFamily: 'x', edgeLabels: sizes.edgeLabels });
    expect(svg.match(/<line /g)).toHaveLength(3);
    expect(svg.match(/marker-end/g)).toHaveLength(4);
    expect(svg.match(/fill="none"[^>]*stroke-dasharray/g)).toHaveLength(1);
  });
});

// @verifies SPEC-SEQ-022
describe('UT-SQPLACE 高さから、メッセージを足す場所を決める', () => {
  it('上にあるメッセージ・メモ・枠の、すぐ下か中になる。最後なら本文の最後に足す', () => {
    const { graph, layout } = layoutOf(
      'A->>B: 1',
      'Note over A: m',
      'alt x',
      'A->>B: 2',
      'else y',
      'A->>B: 3',
      'end',
      'rect red',
      'A->>B: 4',
      'end',
      'A->>B: 5',
    );
    const slots = layout.sequence?.slots ?? [];
    const statements = graph.sequence?.statements ?? [];
    const names = new Map([
      ...graph.edges.map((e) => [e.id, e.label] as const),
      ...(graph.notes ?? []).map((n) => [n.id, n.label] as const),
      ...statements.flatMap((s) => (s.key ? [[s.key, s.frame?.word ?? ''] as const] : [])),
    ]);
    const shown = (y: number) => {
      const place = messagePlaceAt(slots, y);
      return typeof place === 'object' ? `${place.side} ${names.get(place.id)}` : place;
    };
    expect(slots.map((s) => s.y)).toEqual(slots.map((s) => s.y).toSorted((a, b) => a - b));
    expect(shown(0)).toBe('top');
    expect(slots.map((s) => shown(s.y + 1))).toEqual([
      ...['after 1', 'after m', 'into alt', 'after 2', 'into else', 'after 3', 'after alt'],
      ...['into rect', 'after 4', 'after rect', undefined],
    ]);
    expect(messagePlaceAt([], 10)).toBeUndefined();
  });
});

// @verifies SPEC-SEQ-024
describe('UT-SQSELF 自分のライフラインの上を引いた範囲', () => {
  it('上へ引いても上が始まりになり、短ければ何もしない', () => {
    expect(selfPull(10, 50)).toEqual({ top: 10, bottom: 50 });
    expect(selfPull(50, 10)).toEqual({ top: 10, bottom: 50 });
    expect(selfPull(10, 10)).toBeNull();
    expect(selfPull(10, 15)).toBeNull();
    expect(selfPull(15, 10)).toBeNull();
  });

  it('その高さで続いている活性の数が分かる。終わりのない活性は数えない', () => {
    const { graph, layout } = layoutOf(
      ...['A->>+B: 1', 'B->>+B: 2', 'deactivate B', 'B-->>-A: 3', 'A->>+B: 4', 'A->>B: 5'],
    );
    const line = (i: number) =>
      (layout.edges.get(graph.edges[i]?.id ?? '')?.points.at(-1)?.y ?? 0) + 1;
    const depthOf = (id: string, y: number) => activationDepthAt(graph, layout, id, y);
    expect([0, line(0), line(1), line(2), line(3), line(4)].map((y) => depthOf('B', y))).toEqual([
      0, 1, 1, 0, 0, 0,
    ]);
    expect(depthOf('A', line(0))).toBe(0);
    const nested = layoutOf('A->>+B: 1', 'A->>+B: 2', 'B->>-A: 3', 'B->>-A: 4');
    const second = nested.layout.edges.get(nested.graph.edges[1]?.id ?? '')?.points[0]?.y ?? 0;
    expect(activationDepthAt(nested.graph, nested.layout, 'B', second + 1)).toBe(2);
  });
});

// @verifies SPEC-SEQ-009
describe('UT-SQNUM 番号の丸', () => {
  const { graph, sizes, layout } = layoutOf(
    'autonumber 98',
    'A->>B:',
    'A->>B:',
    'A->>A:',
    'A->>A: 長い文字',
    'B->>A: 文字',
    'A->>B:',
  );
  const starts = graph.edges.map((e) => layout.edges.get(e.id)?.points[0] ?? { x: 0, y: 0 });

  it('続けて送っても、丸どうしと、参加者の箱に重ならない', () => {
    expect(starts[0]?.y).toBeGreaterThanOrEqual(40 + NUMBER_RADIUS);
    starts.slice(1).forEach((p, i) => {
      expect(p.y - (starts[i]?.y ?? 0)).toBeGreaterThan(NUMBER_RADIUS * 2);
    });
  });

  it('SVG に、丸と番号を描き、画像の中に収める', () => {
    const { svg } = toSvg(graph, layout, { fontFamily: 'x', edgeLabels: sizes.edgeLabels });
    expect(svg.match(/<circle /g)).toHaveLength(6);
    expect(svg).toContain('>98<');
    expect(svg).toContain('>103<');
  });

  it('桁が多いほど、文字を小さくする', () => {
    const texts = ['7', '123', '1000.25'].map(numberFont);
    expect(texts).toEqual([...texts].sort((a, b) => b - a));
    expect(new Set(texts).size).toBe(3);
  });
});

// @verifies SPEC-SEQ-010
describe('UT-SQACT 活性の帯', () => {
  const barsOf = (...lines: string[]) => {
    const drawn = layoutOf(...lines);
    const routes = drawn.graph.edges.map((e) => drawn.layout.edges.get(e.id)?.points ?? []);
    const lines_ = drawn.layout.sequence?.lifelines.map((l) => l.x) ?? [];
    return { ...drawn, routes, centers: lines_, bars: drawn.layout.sequence?.bars ?? [] };
  };

  it.each([
    [['A->>+B: 1', 'B-->>-A: 2']],
    [['A->>+B: 1', 'B->>+B: 2', 'B-->>-B: 3', 'B-->>-A: 4']],
    [['activate A', 'A->>B: 1', 'deactivate A', 'A->>B: 2']],
    [['A->>+B: 1', 'A->>+B: 2', 'B-->>-A: 3']],
    [['A->>+B: 1', 'loop x', '  B->>+C: 2', '  C-->>-B: 3', 'end', 'B-->>-A: 4']],
    [['A->>+B: 1', 'B->>+B: 2', 'deactivate B', 'B-->>-A: 3']],
    [['A->>+B: 1']],
  ])('%j の帯の数・重なり・持ち主が、本物の Mermaid と同じになる', async (lines) => {
    const { bars, centers, graph } = barsOf(...lines);
    const own = bars.map((b) => {
      const column = centers.findLastIndex((x) => x <= b.x + b.width / 2);
      return [graph.nodes[column]?.id, Math.round((b.x + 5 - (centers[column] ?? 0)) / 5)];
    });
    const { svg } = await mermaidRenderer.render(`sequenceDiagram\n${lines.join('\n')}\n`);
    const real = [...svg.matchAll(/class="activation(\d)"[^>]*data-color-id="color-(\d)"/g)].map(
      (m) => [graph.nodes[Number(m[2])]?.id, Number(m[1])],
    );
    expect(own).toEqual(real);
  });

  it('始めたメッセージの線から、終えたメッセージの線まで伸びる', () => {
    const { bars, routes } = barsOf('A->>B: 0', 'A->>+B: 1', 'B->>B: 2', 'B-->>-A: 3');
    expect(bars).toHaveLength(1);
    expect(bars[0]?.y).toBe(routes[1]?.[0]?.y);
    expect((bars[0]?.y ?? 0) + (bars[0]?.height ?? 0)).toBe(routes[3]?.[0]?.y);
  });

  it('矢印は、帯の縁につながる', () => {
    const { bars, routes, centers } = barsOf(
      'A->>+B: 1',
      'B->>C: 2',
      'C->>B: 3',
      'B->>B: 4',
      'B-->>-A: 5',
      'A->>B: 6',
    );
    const [left, right] = [bars[0]?.x ?? 0, (bars[0]?.x ?? 0) + (bars[0]?.width ?? 0)];
    expect(routes.map((r) => [r[0]?.x, r.at(-1)?.x])).toEqual([
      [centers[0], left],
      [right, centers[2]],
      [centers[2], right],
      [right, right],
      [left, centers[0]],
      [centers[0], centers[1]],
    ]);
  });

  it('すぐに終わる活性も、見える長さにする', () => {
    const { bars } = barsOf('A->>B: 1', 'activate B', 'deactivate B');
    expect(bars[0]?.height).toBeGreaterThanOrEqual(18);
  });

  it('SVG に帯を描く', () => {
    const { graph, layout, sizes, bars } = barsOf('A->>+B: 1', 'B-->>-A: 2');
    const { svg } = toSvg(graph, layout, { fontFamily: 'x', edgeLabels: sizes.edgeLabels });
    expect(svg).toContain(`<rect x="${bars[0]?.x}" y="${bars[0]?.y}" width="10"`);
  });
});

// @verifies SPEC-SEQ-012
describe('UT-SQFRAME シーケンス図の枠', () => {
  const NESTED = [
    'A->>B: 0',
    'alt 在庫あり',
    '  B->>C: 1',
    '  loop 毎日',
    '    C->>C: 2',
    '  end',
    'else なし',
    '  B-->>A: 3',
    'end',
    'A->>B: 4',
  ];
  const framesOf = (...lines: string[]) => {
    const drawn = layoutOf(...lines);
    const routes = drawn.graph.edges.map((e) => drawn.layout.edges.get(e.id)?.points ?? []);
    return { ...drawn, routes, frames: drawn.layout.sequence?.frames ?? [] };
  };
  const sidesOf = (box: { x: number; y: number; width: number; height: number } | undefined) => {
    const { x = 0, y = 0, width = 0, height = 0 } = box ?? {};
    return { left: x, top: y, right: x + width, bottom: y + height };
  };

  it.each([
    [NESTED],
    [['par 一', 'A->>B: 1', 'and 二', 'A->>B: 2', 'and', 'A->>B: 3', 'end']],
    [['critical x', 'A->>B: 1', 'option y', 'end', 'break z', 'A->>B: 2', 'end']],
    [['opt', 'end', 'par_over p', 'A->>B: 1', 'end']],
  ])('%j の枠の種類・題・区切りが、本物の Mermaid と同じになる', async (lines) => {
    const { frames } = framesOf(...lines);
    const own = frames.map(({ word, captions }) => [
      word === 'par_over' ? 'par' : word,
      captions.length - 1,
      captions.flatMap((c) => (c.text ? [`[${c.text}]`] : [])),
    ]);
    const { svg } = await mermaidRenderer.render(`sequenceDiagram\n${lines.join('\n')}\n`);
    const real = svg
      .split(/<g class="fragment fragment-/)
      .slice(1)
      .map((part) => [
        />([^<]+)<\/text>/.exec(part.slice(part.indexOf('class="labelText"')))?.[1],
        part.match(/class="loopSection"/g)?.length ?? 0,
        [...part.matchAll(/class="(?:loopText|sectionTitle)"[^>]*>([^<]+)</g)].map((m) => m[1]),
      ]);
    expect(own).toEqual(real);
  });

  it('枠は中のメッセージだけを囲み、内側の枠は外側より小さい', () => {
    const { frames, routes } = framesOf(...NESTED);
    const [outer, inner] = [sidesOf(frames[0]?.box), sidesOf(frames[1]?.box)];
    const ys = routes.map((r) => r.map((p) => p.y));
    expect(outer.top).toBeGreaterThan(Math.max(...(ys[0] ?? [])));
    expect(outer.bottom).toBeGreaterThan(Math.max(...(ys[3] ?? [])));
    expect(outer.bottom).toBeLessThan(Math.min(...(ys[4] ?? [])));
    for (const p of routes[1] ?? []) {
      expect(p.x).toBeGreaterThan(outer.left);
      expect(p.x).toBeLessThan(outer.right);
    }
    expect(inner.left).toBeGreaterThan(outer.left);
    expect(inner.right).toBeLessThan(outer.right);
    expect(inner.top).toBeGreaterThan(outer.top);
    expect(inner.bottom).toBeLessThan(frames[0]?.captions[1]?.y ?? 0);
  });

  it('題の行は、メッセージの文字と重ならない', () => {
    const { frames, graph, layout } = framesOf(...NESTED);
    const rows = [
      ...frames.flatMap((f) => f.captions.map((c) => [c.y, c.y + c.height])),
      ...graph.edges.map((e) => {
        const y = layout.edges.get(e.id)?.labelCenter?.y ?? 0;
        return [y - 12, y + 12];
      }),
    ].sort(([a = 0], [b = 0]) => a - b);
    rows.slice(1).forEach(([top], i) => {
      expect(top).toBeGreaterThanOrEqual(rows[i]?.[1] ?? 0);
    });
  });

  it('長い題と、深い入れ子でも、枠が図からはみ出さない', () => {
    const open = Array.from({ length: 6 }, () => `loop ${'長'.repeat(60)}`);
    const { frames, layout } = framesOf(...open, 'A->>B: 1', ...open.map(() => 'end'));
    const size = layout.sequence?.size;
    for (const { box, captions } of frames) {
      const { left, right, bottom } = sidesOf(box);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(size?.width ?? 0);
      expect(bottom).toBeLessThanOrEqual(size?.height ?? 0);
      expect(sidesOf(captions[0]?.title ?? undefined).right).toBeLessThanOrEqual(right);
    }
  });

  it('SVG に、枠・区切り・題と、rect の色を描く', () => {
    const { graph, layout, sizes } = framesOf(...NESTED, 'rect rgb(1, 2, 3)', 'A->>B: 5', 'end');
    const { svg } = toSvg(graph, layout, { fontFamily: 'x', edgeLabels: sizes.edgeLabels });
    expect(svg.match(/stroke-dasharray="2 2"/g)).toHaveLength(2);
    expect(svg.match(/stroke-dasharray="3 3"/g)).toHaveLength(1);
    for (const text of ['[在庫あり]', '[なし]', '[毎日]']) expect(svg).toContain(`>${text}<`);
    expect(svg).toContain('fill="rgb(1, 2, 3)"');
  });

  it('色として読めない文字は、SVG に入れない', () => {
    expect(rectColor('url(https://example.com/x)')).toBe('#f0f0f4');
    expect(rectColor('rgba(0, 0, 255, .1)')).toBe('rgba(0, 0, 255, .1)');
  });
});

// @verifies SPEC-SEQ-017
describe('UT-SQBOX 参加者の囲みと題の配置', () => {
  const inside = (outer: { x: number; width: number }, inner: { x: number; width: number }) =>
    outer.x < inner.x && inner.x + inner.width < outer.x + outer.width;
  const drawn = layoutOf(
    ...['title 注文の流れ', 'box Aqua 社内', 'participant A', 'participant B', 'end'],
    ...['box とても長い見出しの付いた、ひとりだけの囲み', 'participant C', 'end'],
    ...['participant D', 'A->>B: 1', 'C->>D: 2'],
  );
  const { nodes, sequence } = drawn.layout;
  const [first, second] = sequence?.boxes ?? [];
  const box = (id: string) => nodes.get(id) ?? { x: 0, y: 0, width: 0, height: 0 };

  it('囲みは、中の参加者と見出しだけを囲み、となりと重ならない', () => {
    if (!first || !second) throw new Error('囲みがない');
    expect(first.color).toBe('Aqua');
    expect(second.color).toBe('');
    for (const id of ['A', 'B']) expect(inside(first.box, box(id))).toBe(true);
    expect(inside(second.box, box('C'))).toBe(true);
    for (const { box: outer, caption } of [first, second]) {
      if (!caption.title) throw new Error('見出しがない');
      expect(inside(outer, caption.title)).toBe(true);
      expect(caption.title.y + caption.title.height).toBeLessThan(box('A').y);
      expect(outer.y + outer.height).toBeGreaterThan(sequence?.lifelines[0]?.bottom ?? 0);
    }
    expect(first.box.x).toBeGreaterThanOrEqual(0);
    expect(first.box.x + first.box.width).toBeLessThan(second.box.x);
    expect(second.box.x + second.box.width).toBeLessThan(box('D').x);
    // ひとりだけなら、参加者は見出しの真ん中の下に来る
    expect(box('C').x + box('C').width / 2).toBeCloseTo(second.box.x + second.box.width / 2);
  });

  it('題は、いちばん上に出る', () => {
    const { title } = sequence ?? {};
    expect(title?.text).toBe('注文の流れ');
    expect((title?.y ?? 0) + (title?.height ?? 0)).toBeLessThanOrEqual(first?.box.y ?? 0);
  });

  it('SVG にも、囲みの色と見出しと題が出る', () => {
    const { svg } = toSvg(drawn.graph, drawn.layout, {
      fontFamily: 'x',
      edgeLabels: drawn.sizes.edgeLabels,
    });
    expect(svg).toContain('fill="Aqua"');
    for (const text of ['社内', '注文の流れ']) expect(svg).toContain(text);
    expect(svg.indexOf('fill="Aqua"')).toBeLessThan(svg.indexOf('<line'));
  });

  it('囲みも題もなければ、上に空きを作らない', () => {
    expect(layoutOf('A->>B: 1').layout.nodes.get('A')?.y).toBe(0);
  });
});
