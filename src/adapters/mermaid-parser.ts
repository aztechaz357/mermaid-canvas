import { type FlowParseResult, parseFlowchart } from '@mermaid-js/diagram-flowchart/language';
import type { DiagramParser, Problem } from '../application/diagram-parser.ts';
import type {
  Direction,
  FlowEdge,
  FlowGraph,
  FlowNode,
  NodeMention,
  NodeShape,
  Range,
} from '../domain/graph.ts';

type Statement = FlowParseResult['ast']['children'][number];
type ChainItem = Extract<Statement, { type: 'Chain' }>['children'][number];
type Mention = Extract<ChainItem, { type: 'Node' }>;
type Link = Extract<ChainItem, { type: 'Edge' }>;

const SHAPES: Readonly<Record<string, NodeShape>> = {
  square: 'rectangle',
  round: 'rounded',
  diamond: 'diamond',
};

function toDirection(written: string): Direction {
  return written === 'LR' || written === 'RL' || written === 'BT' ? written : 'TB';
}

function copyRange({ start, end }: Range): Range {
  return { start, end };
}

/** Mermaid の矢印の範囲は前後の空白を含むので、取り除く。 */
function trimRange(source: string, range: Range): Range {
  const written = source.slice(range.start, range.end);
  const start = range.start + (written.length - written.trimStart().length);
  return { start, end: start + written.trim().length };
}

function chainItems(statements: readonly Statement[]): ChainItem[] {
  return statements.flatMap((s) => {
    if (s.type === 'Chain') return s.children;
    if (s.type === 'Subgraph') return chainItems(s.children);
    return [];
  });
}

function toGraph(source: string, { model, ast }: FlowParseResult): FlowGraph {
  const mentions = new Map<string, Mention[]>();
  const links = new Map<string, Link>();
  for (const item of chainItems(ast.children)) {
    if (item.type === 'Edge') links.set(item.id, item);
    else mentions.set(item.name, [...(mentions.get(item.name) ?? []), item]);
  }

  // サブグラフを矢印でつなぐと、Mermaid はノードの一覧にも入れる
  const subgraphIds = model.subgraphs.map((s) => s.id);
  const isSubgraph = new Set(subgraphIds);

  const nodes = model.vertices
    .filter((v) => !isSubgraph.has(v.id))
    .map((v): FlowNode => {
      const written = mentions.get(v.id) ?? [];
      const inDataBlock = v.metadata?.label !== undefined;
      const label = inDataBlock ? undefined : written.findLast((m) => m.label)?.label;
      return {
        id: v.id,
        label: v.text,
        shape: v.type === undefined ? 'rectangle' : (SHAPES[v.type] ?? 'other'),
        labelRange: label ? copyRange(label.range) : null,
        mentions: written.map(
          (m): NodeMention => ({ range: copyRange(m.range), idRange: copyRange(m.nameRange) }),
        ),
      };
    });

  const edges = model.edges.flatMap((e): FlowEdge[] => {
    const link = links.get(e.ast);
    if (!link) return [];
    return [
      {
        id: e.ast,
        from: e.start,
        to: e.end,
        label: e.text,
        kind: e.type === 'arrow_point' && e.stroke === 'normal' ? 'arrow' : 'other',
        arrowRange: trimRange(source, link.linkRange),
      },
    ];
  });

  return { direction: toDirection(model.direction), nodes, edges, subgraphIds };
}

/** Mermaid の公開の解析器を使う。Mermaid の型は、このファイルの外に出さない。 */
export const mermaidParser: DiagramParser = {
  parse(source) {
    const result = parseFlowchart(source);
    const problems = result.diagnostics.map(
      (d): Problem => ({
        severity: d.severity === 'error' ? 'error' : 'warning',
        message: d.message,
        range: copyRange(d.range),
      }),
    );
    return { graph: toGraph(source, result), problems };
  },
};
