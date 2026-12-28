import { detectBlock } from '@mermaid-js/diagram-block/language';
import { detectClass } from '@mermaid-js/diagram-class/language';
import { detectEr } from '@mermaid-js/diagram-er/language';
import {
  detectFlowchart,
  type FlowParseResult,
  parseFlowchart,
} from '@mermaid-js/diagram-flowchart/language';
import { detectGantt } from '@mermaid-js/diagram-gantt/language';
import { detectJourney } from '@mermaid-js/diagram-journey/language';
import { detectMindmap } from '@mermaid-js/diagram-mindmap/language';
import { detectRequirement } from '@mermaid-js/diagram-requirement/language';
import { detectSequence } from '@mermaid-js/diagram-sequence/language';
import { detectState } from '@mermaid-js/diagram-state/language';
import { detectTimeline } from '@mermaid-js/diagram-timeline/language';
import type { DiagramParser, Problem } from '../application/diagram-parser.ts';
import { directionPlace } from '../domain/direction.ts';
import { outerFirst } from '../domain/frames.ts';
import type {
  Direction,
  EdgeKind,
  FlowEdge,
  FlowGraph,
  FlowNode,
  FlowStatement,
  Frame,
  FramePlace,
  LabelPlace,
  NodeMention,
  NodePosition,
  NodeShape,
  Point,
  PositionBlock,
  Range,
  ShapePlace,
} from '../domain/graph.ts';
import { newNodeId } from '../domain/plan-edit.ts';
import { type Text, text } from '../domain/text.ts';
import { parseBlockDiagram } from './block-parser.ts';
import { detectContainer, parseContainer } from './c4-parser.ts';
import { parseClassDiagram } from './class-parser.ts';
import { parseErDiagram } from './er-parser.ts';
import { parseGanttDiagram } from './gantt-parser.ts';
import { parseJourneyDiagram } from './journey-parser.ts';
import { copyRange, framePlace, lockedLabel, toPlainLabel } from './mermaid-text.ts';
import { parseMindmapDiagram } from './mindmap-parser.ts';
import { paintReader } from './node-paint.ts';
import { parseRequirementDiagram } from './requirement-parser.ts';
import { parseSequenceDiagram } from './sequence-parser.ts';
import { parseStateDiagram } from './state-parser.ts';
import { parseTimelineDiagram } from './timeline-parser.ts';
import { detectUsecase, parseUsecaseDiagram } from './usecase-parser.ts';

type Statement = FlowParseResult['ast']['children'][number];
type ChainItem = Extract<Statement, { type: 'Chain' }>['children'][number];
type Mention = Extract<ChainItem, { type: 'Node' }>;
type Link = Extract<ChainItem, { type: 'Edge' }>;

const SHAPES: Readonly<Record<string, NodeShape>> = {
  square: 'rectangle',
  round: 'rounded',
  diamond: 'diamond',
  circle: 'circle',
  cylinder: 'cylinder',
};

function toDirection(written: string): Direction {
  return written === 'LR' || written === 'RL' || written === 'BT' ? written : 'TB';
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

function toEdgeLabelPlace(link: Link, label: string, arrow: Range, shared: boolean): LabelPlace {
  if (shared) {
    return {
      kind: 'locked',
      reason: text(
        'Change the text of arrows joined with & in the code',
        '& でまとめた矢印の文字は、コードで変えてください',
      ),
    };
  }
  if (!link.label) return { kind: 'absent', insertAt: arrow.end };
  return (
    lockedLabel(link.label.type === 'markdown', label) ?? {
      kind: 'written',
      range: copyRange(link.label.range),
    }
  );
}

/** `style A …` だけで図に出たノード */
const NOWHERE = {
  kind: 'locked',
  reason: text(
    'Could not find where this node is written',
    'このノードの書かれた場所が分かりません',
  ),
} as const;

function toLabelPlace(source: string, written: readonly Mention[], vertexText: string): LabelPlace {
  const [first] = written;
  if (!first) return NOWHERE;
  if (written.some((m) => m.dataRange && !isPositionOnly(source, m.dataRange))) {
    return {
      kind: 'locked',
      reason: text(
        'Change the label of a node written with @{ } in the code',
        '@{ } で書かれたノードのラベルは、コードで変えてください',
      ),
    };
  }
  const label = written.findLast((m) => m.label)?.label;
  if (!label) return { kind: 'absent', insertAt: first.nameRange.end };
  return (
    lockedLabel(label.type === 'markdown', vertexText) ?? {
      kind: 'written',
      range: copyRange(label.range),
    }
  );
}

// @trace SPEC-EDIT-021
/** 形を決めている括弧。何か所にも書いてあれば、最後のものが効く。 */
function toShapePlace(source: string, written: readonly Mention[]): ShapePlace {
  const [first] = written;
  if (!first) return NOWHERE;
  if (written.some((m) => m.dataRange && !isPositionOnly(source, m.dataRange)))
    return {
      kind: 'locked',
      reason: text(
        'Change the shape of a node whose shape or label is written with @{ } in the code',
        '形やラベルを @{ } で書いたノードの形は、コードで変えてください',
      ),
    };
  const last = written.findLast((m) => m.label);
  if (!last?.label) return { kind: 'absent', insertAt: first.nameRange.end };
  const label = copyRange(last.label.range);
  const close = /^\s*[\])}/\\]+/.exec(source.slice(label.end, last.range.end))?.[0] ?? '';
  return {
    kind: 'written',
    range: { start: last.nameRange.end, end: label.end + close.length },
    label,
  };
}

type ChainStatement = Extract<Statement, { type: 'Chain' }>;

function toChain(source: string, chain: ChainStatement, parent: string | null): FlowStatement {
  const edgesAt = new Map<number, Link[]>();
  const mentions: Mention[] = [];
  for (const item of chain.children) {
    if (item.type === 'Node') mentions.push(item);
    else {
      const { start } = item.linkRange;
      edgesAt.set(start, [...(edgesAt.get(start) ?? []), item]);
    }
  }
  // 解析結果の並びでは組の境目が分からないので、矢印の位置で分ける
  const starts = [...edgesAt.keys()].sort((a, b) => a - b);
  const groups = [0, ...starts].map((from, i) => {
    const until = starts[i] ?? Number.POSITIVE_INFINITY;
    return mentions
      .filter((m) => m.range.start >= from && m.range.start < until)
      .map((m) => ({
        id: m.name,
        range: copyRange(m.range),
        idRange: copyRange(m.nameRange),
      }));
  });
  const links = starts.flatMap((start, i) => {
    const edges = edgesAt.get(start) ?? [];
    const [first] = edges;
    if (!first) return [];
    const { start: from, end } = trimRange(source, first.linkRange);
    // `A e1@-->` では、矢印の範囲が ID の手前の空白を含まない
    const before = groups[i]?.at(-1)?.range.end ?? first.linkRange.start;
    return [
      {
        range: { start: Math.min(before, first.linkRange.start), end: first.linkRange.end },
        edgeIds: edges.map((e) => e.id),
        isNamed: /^[^\s|"<>=.-][^\s|"]*@/.test(source.slice(from, end)),
      },
    ];
  });
  return { kind: 'chain', range: copyRange(chain.range), parent, groups, links };
}

const REFERENCE = /^(?:style|class|click)\s+([^\s,]+(?:\s*,\s*[^\s,]+)*)/;
const LINK_STYLE = /^linkStyle\s+(\d+(?:\s*,\s*\d+)*)/;

function toTargets(source: string, range: Range, pattern: RegExp): Range | null {
  const [whole, targets] = pattern.exec(source.slice(range.start, range.end)) ?? [];
  if (whole === undefined || targets === undefined) return null;
  const end = range.start + whole.length;
  return { start: end - targets.length, end };
}

function toStatements(
  source: string,
  statements: readonly Statement[],
  parent: string | null,
): FlowStatement[] {
  return statements.flatMap((s): FlowStatement[] => {
    if (s.type === 'Chain') return [toChain(source, s, parent)];
    if (s.type === 'Subgraph') return toStatements(source, s.children, s.name);
    const range = copyRange(s.range);
    if (s.type === 'Style' || s.type === 'Class' || s.type === 'Click') {
      const targets = toTargets(source, range, REFERENCE);
      if (!targets) return [];
      const ids = source.slice(targets.start, targets.end).split(/\s*,\s*/);
      return [{ kind: 'reference', range, targets, ids }];
    }
    if (s.type === 'LinkStyle') {
      const targets = toTargets(source, range, LINK_STYLE);
      return targets ? [{ kind: 'linkStyle', range, targets }] : [];
    }
    return [];
  });
}

type Subgraph = Extract<Statement, { type: 'Subgraph' }>;

function subgraphsIn(statements: readonly Statement[]): Subgraph[] {
  return statements.flatMap((s) => (s.type === 'Subgraph' ? [s, ...subgraphsIn(s.children)] : []));
}

/** サブグラフの書き方。ID がなければ、題を変えるときに付ける。 */
function toPlace(source: string, { name, title, range, children }: Subgraph): FramePlace | null {
  const open = /^subgraph(?:"[^"]*"|[^\n;"])*/i;
  const place = framePlace(source, range, open, 'end', children);
  if (!place) return null;
  const id = /^subGraph\d+$/.test(name) ? newNodeId(source) : name;
  if (!title) {
    const at = place.header.end;
    return {
      ...place,
      title: { kind: 'place', range: { start: at, end: at }, before: ` ${id}[`, after: ']' },
    };
  }
  const locked = lockedLabel(title.type === 'markdown' || /^["\s]*`/.test(title.text), title.text);
  if (locked?.kind === 'locked') return { ...place, title: locked };
  const isOnlyTitle = /^subgraph\s+$/i.test(source.slice(range.start, title.range.start));
  const [before, after] = isOnlyTitle ? [`${id}[`, ']'] : ['', ''];
  return { ...place, title: { kind: 'place', range: copyRange(title.range), before, after } };
}

/** 同じものが 2 つの枠に書かれていたら、Mermaid と同じく、先に閉じた枠に入れる。 */
function toFrames(
  source: string,
  { model: { subgraphs, swimlane }, ast }: FlowParseResult,
  paintOf: (id: string) => Pick<Frame, 'paint'>,
): Frame[] {
  const written = Map.groupBy(subgraphsIn(ast.children), (s) => s.name);
  const ids = new Set(subgraphs.map((s) => s.id));
  const parents = new Map<string, string>();
  const isInside = (id: string, outer: string) => {
    for (let at: string | undefined = id; at !== undefined; at = parents.get(at))
      if (at === outer) return true;
    return false;
  };
  // 互いに入っている枠は、片方だけを中に入れる
  for (const { id, nodes } of subgraphs.toReversed())
    for (const member of nodes)
      if (!ids.has(member) || !isInside(id, member)) parents.set(member, id);
  return outerFirst(
    subgraphs.map(({ id, title, dir, nodes }): Frame => {
      const [block, ...others] = written.get(id) ?? [];
      const place = block && others.length === 0 && toPlace(source, block);
      return {
        id,
        kind: swimlane && !parents.has(id) ? 'lane' : 'subgraph',
        title: toPlainLabel(title),
        parent: parents.get(id) ?? null,
        nodeIds: [...new Set(nodes)].filter((n) => !ids.has(n) && parents.get(n) === id),
        direction: dir === undefined ? null : toDirection(dir.toUpperCase()),
        ...(place ? { place } : {}),
        ...paintOf(id),
      };
    }),
  );
}

// @trace SPEC-SWIMLANE-006
/** スイムレーン図で、書いてあっても図に使われないもの。 */
function hiddenInLanes(
  { subgraphs }: FlowParseResult['model'],
  nodes: readonly FlowNode[],
  frames: readonly Frame[],
): Text[] {
  const around = (id: string | undefined): string | undefined => {
    const parent = frames.find((f) => f.id === id)?.parent;
    return typeof parent === 'string' ? around(parent) : id;
  };
  const shared = nodes.flatMap(({ id, label }) => {
    const kept = around(frames.find((f) => f.nodeIds.includes(id))?.id);
    const isShared = subgraphs.some((s) => s.listed?.includes(id) && around(s.id) !== kept);
    const lane = frames.find((f) => f.id === kept);
    return isShared && lane ? [{ label, title: lane.title || lane.id }] : [];
  });
  return [
    ...shared.map(({ label, title }) =>
      text(
        `"${label}" is written in two or more lanes, so it is shown in the first one, "${title}"`,
        `「${label}」は 2 つ以上のレーンに書かれているので、先に書いた「${title}」に出ます`,
      ),
    ),
    ...(frames.some((f) => f.direction)
      ? [
          text(
            'Swimlane diagrams do not use a direction inside a subgraph',
            'スイムレーン図では、subgraph の中の direction は使われません',
          ),
        ]
      : []),
    ...(nodes.some((n) => n.position.blocks.length > 0 || n.position.mixed)
      ? [
          text(
            'Swimlane diagrams do not use node positions',
            'スイムレーン図では、ノードの位置の指定は使われません',
          ),
        ]
      : []),
  ];
}

// @trace SPEC-EDIT-017
/** 描き分けられる線。ほかは `other` にする */
const EDGE_KINDS: Readonly<Record<string, EdgeKind>> = {
  'arrow_point normal': 'arrow',
  'arrow_point dotted': 'dotted',
  'arrow_point thick': 'thick',
  'arrow_open normal': 'line',
  'arrow_open dotted': 'dottedLine',
  'arrow_open thick': 'thickLine',
};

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
  const isSubgraph = new Set(model.subgraphs.map((s) => s.id));

  const colors = paintReader(model.classes);
  const vertexOf = new Map(model.vertices.map((v) => [v.id, v]));
  /** `style` や矢印に枠の名前を書くと、ノードの一覧にも入り、そちらの指定が使われる */
  const framePaint = (id: string) => {
    const own = vertexOf.get(id) ?? model.subgraphs.find((s) => s.id === id);
    return colors.paint(own?.classes ?? [], vertexOf.get(id)?.styles);
  };
  const nodes = model.vertices
    .filter((v) => !isSubgraph.has(v.id))
    .map((v): FlowNode => {
      const written = mentions.get(v.id) ?? [];
      return {
        id: v.id,
        label: toPlainLabel(v.text),
        shape: v.type === undefined ? 'rectangle' : (SHAPES[v.type] ?? 'other'),
        // すべてのノードに、`default` と `node` のクラスが先に付く
        ...colors.paint(['default', 'node', ...(v.classes ?? [])], v.styles),
        shapePlace: toShapePlace(source, written),
        labelPlace: toLabelPlace(source, written, v.text),
        // スイムレーン図では、位置の指定は使われない
        position: toPosition(source, model.swimlane ? undefined : v.pin, written, ownStatements),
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
        kind: EDGE_KINDS[`${e.type} ${e.stroke}`] ?? 'other',
        labelPlace: toEdgeLabelPlace(link, e.text, arrowRange, shared),
        arrowRange,
        ...(e.length === undefined ? {} : { length: e.length }),
      },
    ];
  });

  const header = ast.children.find((s) => s.type === 'Header');
  const lastStatement = ast.children.findLast((s) => s.type !== 'Header');
  const frames = toFrames(source, { model, ast } as FlowParseResult, framePaint);
  const place = header && directionPlace(source, header.range);
  return {
    ...(model.swimlane ? { swimlane: { hidden: hiddenInLanes(model, nodes, frames) } } : {}),
    ...colors.unpainted(
      !!model.defaultStyle || model.edges.some((e) => e.style?.length || e.classes?.length),
    ),
    direction: toDirection(model.direction),
    ...(place ? { directionPlace: place } : {}),
    nodes,
    edges,
    frames,
    statements: toStatements(source, ast.children, null),
    lastStatement: lastStatement ? copyRange(lastStatement.range) : null,
    header: header ? copyRange(header.range) : null,
  };
}

function parseFlow(source: string) {
  const result = parseFlowchart(source);
  return { graph: toGraph(source, result), diagnostics: result.diagnostics };
}

function parserFor(source: string) {
  if (detectSequence(source)) return parseSequenceDiagram;
  if (detectClass(source)) return parseClassDiagram;
  if (detectEr(source)) return parseErDiagram;
  if (detectMindmap(source)) return parseMindmapDiagram;
  if (detectGantt(source)) return parseGanttDiagram;
  if (detectContainer(source)) return parseContainer;
  if (detectUsecase(source)) return parseUsecaseDiagram;
  if (detectRequirement(source)) return parseRequirementDiagram;
  if (detectTimeline(source)) return parseTimelineDiagram;
  if (detectJourney(source)) return parseJourneyDiagram;
  if (detectBlock(source)) return parseBlockDiagram;
  return detectState(source) ? parseStateDiagram : parseFlow;
}

/** 図にできる種類の本文か。中身の誤りは見ない。 */
export function supportsDiagram(source: string): boolean {
  const detectors = [
    detectSequence,
    detectClass,
    detectEr,
    detectMindmap,
    detectGantt,
    detectContainer,
    detectUsecase,
    detectRequirement,
    detectTimeline,
    detectJourney,
    detectBlock,
    detectState,
    detectFlowchart,
  ];
  return detectors.some((detect) => detect(source));
}

// @trace SPEC-VIEW-002 SPEC-VIEW-003 SPEC-VIEW-006 SPEC-VIEW-012 SPEC-MOVE-002
/** Mermaid の公開の解析器を使う。Mermaid の型は、このファイルの外に出さない。 */
export const mermaidParser: DiagramParser = {
  parse(source) {
    const parse = parserFor(source);
    const { graph, diagnostics } = parse(source);
    const problems = diagnostics.map(
      (d): Problem => ({
        severity: d.severity === 'error' ? 'error' : 'warning',
        message: d.message,
        range: copyRange(d.range),
      }),
    );
    return { graph, problems };
  },
};
