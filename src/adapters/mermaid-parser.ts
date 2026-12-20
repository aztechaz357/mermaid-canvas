import { decodeEntities } from '@mermaid-js/core/parser-kit';
import { type FlowParseResult, parseFlowchart } from '@mermaid-js/diagram-flowchart/language';
import type { DiagramParser, Problem } from '../application/diagram-parser.ts';
import type {
  Direction,
  FlowEdge,
  FlowGraph,
  FlowNode,
  LabelPlace,
  NodeMention,
  NodePosition,
  NodeShape,
  Point,
  PositionBlock,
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

/** Mermaid が返すラベルを、図に出る文字に直す。 */
function toPlainLabel(text: string): string {
  return decodeEntities(text.replace(/<[bB][rR]\s*\/?>|\\n/g, '\n'));
}

const HTML_TAG = /<(?!br\s*\/?>)[a-z/!][^>]*>/i;

/** 位置だけを書いた `@{ x: 1, y: 2 }`。 */
const POSITION_ONLY =
  /^@\{\s*(?:["']?[xy]["']?\s*:\s*-?[\d.]+(?:e\d+)?\s*(?:,\s*|(?=["'xy}])))+\}$/;
/** ほかの指定と混ざった位置。文字列の中の `x:` にも当たるが、その場合も安全な側に断るだけで済む。 */
const HAS_POSITION = /[{,\n]\s*["']?[xy]["']?\s*:/;

function isPositionOnly(source: string, { start, end }: Range): boolean {
  return POSITION_ONLY.test(source.slice(start, end));
}

function toPosition(
  source: string,
  pin: Point | undefined,
  written: readonly Mention[],
  ownStatements: ReadonlySet<ChainItem>,
): NodePosition {
  const blocks: PositionBlock[] = [];
  let mixed = false;
  for (const m of written) {
    if (!m.dataRange) continue;
    if (isPositionOnly(source, m.dataRange)) {
      const isAlone = ownStatements.has(m) && m.dataRange.start === m.nameRange.end;
      blocks.push({
        range: copyRange(m.dataRange),
        statement: isAlone ? copyRange(m.range) : null,
      });
    } else {
      mixed ||= HAS_POSITION.test(source.slice(m.dataRange.start, m.dataRange.end));
    }
  }
  return { value: pin ? { x: pin.x, y: pin.y } : null, blocks, mixed };
}

function lockedLabel(type: string, text: string): LabelPlace | null {
  if (type === 'markdown') {
    return { kind: 'locked', reason: 'Markdown のラベルは、コードで変えてください' };
  }
  if (HTML_TAG.test(text)) {
    return { kind: 'locked', reason: 'HTML を含むラベルは、コードで変えてください' };
  }
  return null;
}

function toEdgeLabelPlace(link: Link, text: string, arrow: Range, shared: boolean): LabelPlace {
  if (shared) {
    return { kind: 'locked', reason: '& でまとめた矢印の文字は、コードで変えてください' };
  }
  if (!link.label) return { kind: 'absent', insertAt: arrow.end };
  return (
    lockedLabel(link.label.type, text) ?? { kind: 'written', range: copyRange(link.label.range) }
  );
}

function toLabelPlace(source: string, written: readonly Mention[], vertexText: string): LabelPlace {
  const [first] = written;
  if (!first) return { kind: 'locked', reason: 'このノードの書かれた場所が分かりません' };
  if (written.some((m) => m.dataRange && !isPositionOnly(source, m.dataRange))) {
    return { kind: 'locked', reason: '@{ } で書かれたノードのラベルは、コードで変えてください' };
  }
  const label = written.findLast((m) => m.label)?.label;
  if (!label) return { kind: 'absent', insertAt: first.nameRange.end };
  return lockedLabel(label.type, vertexText) ?? { kind: 'written', range: copyRange(label.range) };
}

function toGraph(source: string, { model, ast }: FlowParseResult): FlowGraph {
  const mentions = new Map<string, Mention[]>();
  const links = new Map<string, Link>();
  for (const item of chainItems(ast.children)) {
    if (item.type === 'Edge') links.set(item.id, item);
    else mentions.set(item.name, [...(mentions.get(item.name) ?? []), item]);
  }

  /** 同じ場所に書かれた矢印の数。`A --> B & C` なら 2 */
  const linksAt = new Map<number, number>();
  for (const { linkRange } of links.values()) {
    linksAt.set(linkRange.start, (linksAt.get(linkRange.start) ?? 0) + 1);
  }

  // サブグラフの中の文は、消すとノードが枠から外れることがあるので含めない
  const ownStatements = new Set<ChainItem>();
  for (const s of ast.children) {
    const [only] = s.type === 'Chain' && s.children.length === 1 ? s.children : [];
    if (only) ownStatements.add(only);
  }

  // サブグラフを矢印でつなぐと、Mermaid はノードの一覧にも入れる
  const subgraphIds = model.subgraphs.map((s) => s.id);
  const isSubgraph = new Set(subgraphIds);

  const nodes = model.vertices
    .filter((v) => !isSubgraph.has(v.id))
    .map((v): FlowNode => {
      const written = mentions.get(v.id) ?? [];
      return {
        id: v.id,
        label: toPlainLabel(v.text),
        shape: v.type === undefined ? 'rectangle' : (SHAPES[v.type] ?? 'other'),
        labelPlace: toLabelPlace(source, written, v.text),
        position: toPosition(source, v.pin, written, ownStatements),
        mentions: written.map(
          (m): NodeMention => ({ range: copyRange(m.range), idRange: copyRange(m.nameRange) }),
        ),
      };
    });

  const edges = model.edges.flatMap((e): FlowEdge[] => {
    const link = links.get(e.ast);
    if (!link) return [];
    const arrowRange = trimRange(source, link.linkRange);
    const shared = (linksAt.get(link.linkRange.start) ?? 0) > 1;
    return [
      {
        id: e.ast,
        from: e.start,
        to: e.end,
        label: toPlainLabel(e.text),
        kind: e.type === 'arrow_point' && e.stroke === 'normal' ? 'arrow' : 'other',
        labelPlace: toEdgeLabelPlace(link, e.text, arrowRange, shared),
        arrowRange,
      },
    ];
  });

  const header = ast.children.find((s) => s.type === 'Header');
  const lastStatement = ast.children.findLast((s) => s.type !== 'Header');
  return {
    direction: toDirection(model.direction),
    nodes,
    edges,
    subgraphIds,
    lastStatement: lastStatement ? copyRange(lastStatement.range) : null,
    header: header ? copyRange(header.range) : null,
  };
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
