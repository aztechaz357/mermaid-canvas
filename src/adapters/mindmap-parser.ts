import { parseMindmap } from '@mermaid-js/diagram-mindmap/language';
import type {
  FlowEdge,
  FlowGraph,
  FlowNode,
  LabelPlace,
  MindmapPlace,
  NodePosition,
  NodeShape,
  Range,
} from '../domain/graph.ts';
import { copyRange, lockedLabel, toPlainLabel } from './mermaid-text.ts';

type Result = ReturnType<typeof parseMindmap>;
type Statement = Result['ast']['children'][number];
type Shape = Statement['shape'];

const NOWHERE: NodePosition = { value: null, blocks: [], mixed: false };

/** 形ごとの、始まりと終わりの記号 */
const BRACKETS: Readonly<Record<Exclude<Shape, 'default'>, readonly [string, string]>> = {
  rect: ['[', ']'],
  rounded: ['(', ')'],
  circle: ['((', '))'],
  cloud: [')', '('],
  bang: ['))', '(('],
  hexagon: ['{{', '}}'],
};

/** 図に出す形。雲・爆発・六角形は、まだ描けない */
const SHAPES: Readonly<Record<Shape, NodeShape>> = {
  default: 'rounded',
  rect: 'rectangle',
  rounded: 'rounded',
  circle: 'circle',
  cloud: 'other',
  bang: 'other',
  hexagon: 'other',
};

const HEADER = /(?:^|\n)[ \t]*mindmap\b[^\r\n]*/;

/** 形の中の文字の場所。形がなく、名前がそのまま文字なら `null` */
function textRange(source: string, s: Statement): Range | null | undefined {
  const written = source.slice(s.range.start, s.range.end);
  if (s.shape === 'default')
    return s.nodeId !== undefined && written === s.nodeId ? null : undefined;
  const [open, close] = BRACKETS[s.shape];
  let at = s.nodeId === undefined ? 0 : written.indexOf(s.nodeId) + s.nodeId.length;
  while (written[at] === ' ' || written[at] === '\t') at++;
  if (at < 0 || !written.startsWith(open, at) || !written.endsWith(close)) return undefined;
  return { start: s.range.start + at + open.length, end: s.range.end - close.length };
}

/** 本文の、1 段の字下げ。親子の字下げの差のうち、はじめに見つかったもの */
function indentUnit(places: readonly MindmapPlace[], byId: Record<string, MindmapPlace>): string {
  for (const p of places) {
    const parent = p.parent === null ? undefined : byId[p.parent];
    if (parent && p.indent.startsWith(parent.indent) && p.indent.length > parent.indent.length)
      return p.indent.slice(parent.indent.length);
  }
  return places.some((p) => p.indent.includes('\t')) ? '\t' : '  ';
}

function toGraph(source: string, { ast, model }: Result): FlowGraph {
  const statements = new Map(ast.children.map((s) => [s.id, s]));
  const places: Record<string, MindmapPlace> = {};
  const traits: Record<string, string> = {};
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  for (const n of model.nodes) {
    const s = statements.get(n.ast);
    if (!s) continue;
    const lineStart = source.lastIndexOf('\n', s.range.start - 1) + 1;
    const parent = n.parent === undefined ? null : (model.nodes[n.parent]?.ast ?? null);
    const text = textRange(source, s);
    places[n.ast] = {
      parent,
      statement: copyRange(s.range),
      end: Math.max(s.range.end, ...s.decorations.map((d) => d.range.end)),
      indent: source.slice(lineStart, s.range.start),
      text: text ?? null,
    };
    traits[n.ast] = JSON.stringify([n.icon?.text ?? '', n.classes, n.markdown ?? false]);
    const label = toPlainLabel(n.label);
    const range = text ?? s.range;
    const labelPlace: LabelPlace =
      text === undefined
        ? {
            kind: 'locked',
            reason: {
              en: 'Change this branch in the code',
              ja: 'この枝は、コードで変えてください',
            },
          }
        : (lockedLabel(n.markdown === true, label) ?? { kind: 'written', range: copyRange(range) });
    nodes.push({
      id: n.ast,
      label,
      shape: SHAPES[n.shape],
      labelPlace,
      position: NOWHERE,
      mentions: [],
    });
    if (parent !== null)
      edges.push({
        id: `edge:${n.ast}`,
        from: parent,
        to: n.ast,
        label: '',
        kind: 'line',
        labelPlace: { kind: 'absent', insertAt: -1 },
        arrowRange: copyRange(s.range),
      });
  }
  const all = Object.values(places);
  const header = HEADER.exec(source);
  const headerRange = header
    ? { start: header.index + header[0].indexOf('mindmap'), end: header.index + header[0].length }
    : null;
  const last = all.at(-1);
  return {
    direction: 'TB',
    nodes,
    edges,
    frames: [],
    statements: [],
    mindmap: {
      places,
      traits,
      unit: indentUnit(all, places),
      hidden: {
        icons: model.nodes.filter((n) => n.icon).length,
        classes: model.nodes.filter((n) => n.classes.length > 0).length,
        markdown: model.nodes.filter((n) => n.markdown).length,
      },
    },
    lastStatement: last ? { start: last.statement.start, end: last.end } : null,
    header: headerRange,
  };
}

// @trace SPEC-MIND-001
/** マインドマップを、フローチャートと同じ図のモデルにする。 */
export function parseMindmapDiagram(source: string) {
  const result = parseMindmap(source);
  const graph = toGraph(source, result);
  // 見出しだけの本文も、図から根を足せるようにする
  const isEmpty = graph.nodes.length === 0 && result.ast.children.length === 0;
  const diagnostics = isEmpty
    ? result.diagnostics.map((d) => ({ ...d, severity: 'warning' as const }))
    : result.diagnostics;
  return { graph, diagnostics };
}
