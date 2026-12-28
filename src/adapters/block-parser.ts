import { parseBlock, type BlockParseResult as Result } from '@mermaid-js/diagram-block/language';
import type {
  BlockCell,
  BlockDetails,
  BlockGrid,
  FlowEdge,
  FlowGraph,
  FlowNode,
  Frame,
  LabelPlace,
  NodeShape,
  Range,
} from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { copyRange, lockedLabel, toPlainLabel } from './mermaid-text.ts';
import { paintReader } from './node-paint.ts';

type Item = Result['ast']['children'][number];
type Block = Result['model']['blocks'][number];
type Mention = Extract<Item, { type: 'Block' | 'Composite' }>;
const shapes: Partial<Record<Block['type'], NodeShape>> = {
  na: 'rectangle',
  square: 'rectangle',
  round: 'rounded',
  diamond: 'diamond',
  circle: 'circle',
  cylinder: 'cylinder',
};
const locked = {
  kind: 'locked',
  reason: text('Change this block in the code', 'このブロックは、コードで変えてください'),
} as const;

/** 引用符ごと差し替える。入れ子の箱の文字は探さない。 */
function labelPlace(source: string, range: Range, label: string, markdown: boolean): LabelPlace {
  const start = source.indexOf('"', range.start);
  const end = source.indexOf('"', start + 1) + 1;
  if (start < range.start || end <= start || end > range.end) return locked;
  return lockedLabel(markdown, label) ?? { kind: 'written', range: { start, end } };
}

function digits(source: string, range: Range): Range | null {
  const match = /(?:\d+|auto)\s*$/.exec(source.slice(range.start, range.end));
  if (!match) return null;
  const start = range.start + match.index;
  return { start, end: start + match[0].trim().length };
}

// @trace SPEC-BLOCK-001 SPEC-BLOCK-002
export function parseBlockDiagram(source: string) {
  const { model, ast, diagnostics } = parseBlock(source);
  const nodes: FlowNode[] = [],
    frames: Frame[] = [],
    edges: FlowEdge[] = [],
    grids: BlockGrid[] = [];
  const settings: string[] = [],
    hidden: Text[] = [];
  const references: string[] = [];
  const parts: BlockDetails['parts'][number][] = [];
  const byAst = new Map<string, Item>();
  const mentions = new Map<string, Mention[]>();
  const linked = new Set<string>();
  function index(items: readonly Item[]) {
    for (const [i, s] of items.entries()) {
      byAst.set(s.id, s);
      if (s.type === 'Block' || s.type === 'Composite') {
        if (s.name !== undefined) {
          const all = mentions.get(s.name) ?? [];
          all.push(s);
          mentions.set(s.name, all);
        }
        if (items[i - 1]?.type === 'Edge' || items[i + 1]?.type === 'Edge') linked.add(s.id);
        if (s.type === 'Composite') index(s.children);
        else
          parts.push({
            kind: 'node',
            id: s.name,
            range: copyRange(s.range),
            bare: !s.shape && s.span === undefined,
          });
      } else if (s.type === 'Edge') {
        parts.push({ kind: 'edge', id: s.id, range: copyRange(s.range), bare: false });
      } else if (s.type === 'Class' || s.type === 'ClassDef' || s.type === 'Style') {
        if (s.type !== 'ClassDef') references.push(...s.targets.map((t) => t.name));
        settings.push(source.slice(s.range.start, s.range.end));
      }
    }
  }
  index(ast.children);
  const colors = paintReader(model.classDefs);
  let formatted = false;
  function grid(
    parent: string | null,
    items: readonly Item[],
    blocks: readonly Block[],
    columns: number,
    title: LabelPlace | null = null,
  ) {
    const cells: BlockCell[] = [];
    const col = items.findLast((s) => s.type === 'Columns');
    grids.push({
      parent,
      columns,
      count: col ? digits(source, col.range) : null,
      title,
      cells,
      first: items[0]?.range ?? null,
      last: items.at(-1)?.range ?? null,
    });
    for (const b of blocks) {
      const s = byAst.get(b.ast);
      if (!s || (s.type !== 'Block' && s.type !== 'Composite' && s.type !== 'Space')) continue;
      const { id } = b;
      const space = b.type === 'space';
      const end =
        s.type === 'Composite' ? (s.children[0]?.range.start ?? s.range.end - 3) : s.range.end;
      const header = source.slice(s.range.start, end).split('%%')[0]?.trimEnd() ?? '';
      const at = s.range.start + header.length;
      const width =
        s.type === 'Space' || linked.has(s.id) || (s.type === 'Composite' && !s.name)
          ? null
          : s.span === undefined
            ? { start: at, end: at }
            : digits(source, { start: s.range.start, end: at });
      cells.push({
        id,
        space,
        span: b.cells ?? b.span,
        range: copyRange(s.range),
        width,
        linked: linked.has(s.id),
        traits:
          b.styles.length ||
          b.classes.length ||
          b.directions ||
          b.markdown ||
          (!shapes[b.type] && !space && b.type !== 'composite')
            ? JSON.stringify([b.type, b.styles, b.classes, b.directions, b.markdown])
            : '',
      });
      if (space) continue;
      const all = mentions.get(id) ?? [];
      const label = toPlainLabel(b.label);
      formatted ||= !!b.markdown;
      if (b.type === 'composite') {
        const composite = s.type === 'Composite' ? s : all.find((m) => m.type === 'Composite');
        frames.push({
          id,
          kind: 'block',
          parent,
          title: label,
          direction: null,
          nodeIds: b.children
            .filter((c) => c.type !== 'space' && c.type !== 'composite')
            .map((c) => c.id),
          ...colors.paint(b.classes, b.styles),
        });
        const title: LabelPlace =
          !composite?.nameRange || all.filter((m) => m.type === 'Composite' || m.shape).length !== 1
            ? locked
            : composite.shape
              ? labelPlace(source, { start: composite.nameRange.end, end: at }, label, !!b.markdown)
              : { kind: 'absent', insertAt: composite.nameRange.end };
        grid(id, composite?.children ?? [], b.children, b.columns ?? -1, title);
        continue;
      }
      const written = all.filter((m) => m.shape);
      const first = written[0];
      const place: LabelPlace =
        written.length > 1
          ? locked
          : first
            ? labelPlace(source, first.range, label, !!b.markdown)
            : s.type === 'Block'
              ? { kind: 'absent', insertAt: s.nameRange.end }
              : locked;
      nodes.push({
        id,
        label,
        shape: shapes[b.type] ?? 'other',
        ...colors.paint(b.classes, b.styles),
        labelPlace: place,
        position: { value: null, blocks: [], mixed: false },
        mentions: [],
      });
    }
  }
  grid(null, ast.children, model.blocks, model.columns);
  for (const e of model.edges) {
    const s = byAst.get(e.ast);
    if (s?.type !== 'Edge') continue;
    const dotted = e.pattern === 'dotted';
    const head = e.arrowTypeEnd === 'arrow_point';
    const other =
      e.thickness === 'thick' ||
      (!!e.arrowTypeStart && e.arrowTypeStart !== 'arrow_open') ||
      (!!e.arrowTypeEnd && !head);
    const label = toPlainLabel(e.label);
    formatted ||= !!e.markdown;
    edges.push({
      id: e.ast,
      from: e.start,
      to: e.end,
      label,
      kind: other ? 'other' : head ? (dotted ? 'dotted' : 'arrow') : dotted ? 'dottedLine' : 'line',
      arrowRange: copyRange(s.range),
      labelPlace:
        s.label === undefined
          ? { kind: 'absent', insertAt: s.range.start }
          : labelPlace(source, s.range, label, !!e.markdown),
    });
  }
  if (formatted)
    hidden.push(text('Markdown is shown as plain text', 'Markdown の文字は、飾らずに出ます'));
  if (nodes.some((n) => n.shape === 'other'))
    hidden.push(
      text('Unsupported shapes are shown as dashed boxes', '未対応の形は点線の四角で出ます'),
    );
  if (edges.some((e) => e.kind === 'other'))
    hidden.push(
      text('Unsupported links are shown as dashed arrows', '未対応の線は点線の矢印で出ます'),
    );
  const match = /(?:^|\n)[ \t]*(block(?:-beta)?)\b/.exec(source);
  const end = match ? match.index + match[0].length : 0;
  const header = match ? { start: end - (match[1]?.length ?? 0), end } : null;
  const graph: FlowGraph = {
    direction: 'LR',
    nodes,
    frames,
    edges,
    statements: [],
    ...colors.unpainted(),
    block: { grids, parts, settings, references, hidden },
    header,
    lastStatement: ast.children.at(-1)?.range ?? null,
  };
  // 見出しだけでも最初の箱を足せるようにする
  const empty = header && /^(?:\s|%%[^\n]*)*$/.test(source.slice(end));
  return {
    graph,
    diagnostics: empty
      ? diagnostics.map((d) => ({ ...d, severity: 'warning' as const }))
      : diagnostics,
  };
}
