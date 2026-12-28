import { parseEr } from '@mermaid-js/diagram-er/language';
import { mentionsInEr } from '../domain/er-edit.ts';
import { outerFirst } from '../domain/frames.ts';
import type {
  ChainMention,
  EndMark,
  EntityAttribute,
  ErStatement,
  FlowEdge,
  FlowGraph,
  FlowNode,
  Frame,
  LabelPlace,
  NodePosition,
  Range,
} from '../domain/graph.ts';
import { copyRange, lockedLabel, toPlainLabel } from './mermaid-text.ts';
import { paintReader } from './node-paint.ts';

type Result = ReturnType<typeof parseEr>;
type Statement = Result['ast']['children'][number];
type Entity = Result['model']['entities'][number];

const NOWHERE: NodePosition = { value: null, blocks: [], mixed: false };

/** エンティティと同じ名前の subgraph と区別できる ID にする。 */
export const subgraphId = (name: string) => `subgraph ${name}`;

/** `style A` や `class A,B hot` の、ID の並び。 */
const REFERENCE = /^(?:style|class)\s+([^\s,]+(?:\s*,\s*[^\s,]+)*)/;
/** subgraph の終わりの `end` */
const END = /(?:^|\n)[ \t]*end(?=[ \t]*(?:;|%%|\r?\n|$))/g;

/** `List~int~` を `List<int>` にする。組にならない `~` は、そのまま残す。 */
function readGenerics(written: string): string {
  let depth = 0;
  let isPaired = true;
  const replaced = written.replace(/~/g, (_, at: number) => {
    const opens = /[\p{L}\p{N}_]/u.test(written[at + 1] ?? '');
    depth += opens ? 1 : -1;
    if (depth < 0) isPaired = false;
    return opens ? '<' : '>';
  });
  return isPaired && depth === 0 ? replaced : written;
}

/** `u` で書く親の印は、記号を描かない */
const toMark = (c: Result['model']['relationships'][number]['from']['cardinality']): EndMark =>
  c === 'mdParent' ? 'none' : c;

const isMarkdown = (written: string) => /^"?`[\s\S]*`"?$/.test(written.trim());

function readStatements(source: string, { ast, model }: Result): ErStatement[] {
  const toSubgraph = new Set(
    model.relationships.flatMap((r) => (r.from.subgraph || r.to.subgraph ? [r.id] : [])),
  );
  const toMention = (s: { name: string; nameRange: Range }): ChainMention => {
    const range = copyRange(s.nameRange);
    return { id: s.name, range, idRange: range };
  };
  /** 解析器の subgraph の範囲は、後ろのコメントまで含むので、`end` までにする */
  const subgraphEnd = (s: Extract<Statement, { type: 'Subgraph' }>, children: ErStatement[]) => {
    const from = Math.max(s.nameRange.end, ...children.map((c) => c.range.end));
    END.lastIndex = from;
    const found = END.exec(source.slice(0, s.range.end));
    return found ? found.index + found[0].length : s.range.end;
  };
  const read = (statements: readonly Statement[], parent: string | null): ErStatement[] =>
    statements.flatMap((s): ErStatement[] => {
      const base = { range: copyRange(s.range), parent };
      switch (s.type) {
        case 'Entity': {
          const alias = s.aliasRange ? copyRange(s.aliasRange) : null;
          return [
            {
              ...base,
              kind: 'entity',
              mention: toMention(s),
              alias,
              block: s.blockRange ? copyRange(s.blockRange) : null,
            },
          ];
        }
        case 'Relationship': {
          const [from, to] = s.children;
          if (!from || !to || !s.relRange || !s.labelRange) return [];
          return [
            {
              ...base,
              kind: 'relationship',
              edgeId: toSubgraph.has(s.id) ? null : s.id,
              from: toMention(from),
              to: toMention(to),
              line: copyRange(s.relRange),
              label: copyRange(s.labelRange),
            },
          ];
        }
        case 'Subgraph': {
          const key = `${s.name}@${s.range.start}`;
          const inner = read(s.children, key);
          const range = { start: s.range.start, end: subgraphEnd(s, inner) };
          return [{ range, parent, kind: 'subgraph', key, name: s.name }, ...inner];
        }
        case 'Style':
        case 'Class': {
          const written = source.slice(base.range.start, base.range.end);
          const [whole, targets] = REFERENCE.exec(written) ?? [];
          if (whole === undefined || targets === undefined) return [];
          const end = base.range.start + whole.length;
          return [{ ...base, kind: 'reference', targets: { start: end - targets.length, end } }];
        }
        default:
          return [];
      }
    });
  return read(ast.children, null);
}

function toLabelPlace(
  source: string,
  entity: Entity,
  statements: readonly ErStatement[],
): LabelPlace {
  const own = statements.flatMap((s) =>
    s.kind === 'entity' && s.mention.id === entity.name ? [s] : [],
  );
  // 表示名を 2 か所に書くと、はじめのほうが使われる
  const written = own.find((s) => s.alias)?.alias;
  if (!written) return { kind: 'absent', insertAt: own[0]?.mention.range.end ?? -1 };
  const raw = source.slice(written.start, written.end);
  return lockedLabel(isMarkdown(raw), entity.alias) ?? { kind: 'written', range: written };
}

const toAttribute = (a: Entity['attributes'][number]): EntityAttribute => ({
  type: toPlainLabel(readGenerics(a.type)),
  name: toPlainLabel(a.name),
  keys: a.keys.join(', '),
  comment: toPlainLabel(a.comment),
});

function toEdges(source: string, { model, ast }: Result): FlowEdge[] {
  const written = new Map(
    ast.children.flatMap((s) => (s.type === 'Relationship' ? [[s.id, s] as const] : [])),
  );
  const nested = (all: readonly Statement[]): void => {
    for (const s of all) {
      if (s.type === 'Relationship') written.set(s.id, s);
      if (s.type === 'Subgraph') nested(s.children);
    }
  };
  nested(ast.children);
  return model.relationships.flatMap((r): FlowEdge[] => {
    const s = written.get(r.id);
    if (r.from.subgraph || r.to.subgraph || !s?.labelRange || !s.relRange) return [];
    const label = toPlainLabel(r.label);
    const raw = source.slice(s.labelRange.start, s.labelRange.end);
    const dotted = !r.identifying;
    return [
      {
        id: r.id,
        from: r.from.name,
        to: r.to.name,
        label,
        kind: dotted ? 'dottedLine' : 'line',
        labelPlace: lockedLabel(isMarkdown(raw), label) ?? {
          kind: 'written',
          range: copyRange(s.labelRange),
        },
        arrowRange: copyRange(s.relRange),
        relation: {
          start: toMark(r.from.cardinality),
          end: toMark(r.to.cardinality),
          dotted,
          startText: '',
          endText: '',
        },
      },
    ];
  });
}

/** 表示用の値では、総称型やキーの間の空白を元に戻せない。原文の範囲を別に取る。 */
function attributeRanges(statements: readonly Statement[], out = new Map<string, Range>()) {
  for (const s of statements) {
    if (s.type === 'Subgraph') attributeRanges(s.children, out);
    if (s.type === 'Entity') for (const a of s.children ?? []) out.set(a.id, copyRange(a.range));
  }
  return out;
}
function toGraph(source: string, result: Result): FlowGraph {
  const ranges = attributeRanges(result.ast.children);
  const { model, ast } = result;
  const statements = readStatements(source, result);
  const mentions = statements.flatMap(mentionsInEr);
  const subgraphs = new Set(model.subgraphs.map((s) => s.name));
  const parentOf = (name: string) =>
    model.subgraphs.find((s) => s.members.includes(name))?.name ?? null;
  const colors = paintReader(model.classes);
  // 同じ名前の subgraph を何か所にも書くと、図では 1 つの枠になる
  const byName = Map.groupBy(model.subgraphs, (s) => s.name);
  const frames = outerFirst(
    [...byName].map(([name, all]): Frame => {
      const parent = parentOf(name);
      return {
        id: subgraphId(name),
        kind: 'subgraph',
        title: toPlainLabel(all[0]?.title ?? name),
        parent: parent === null ? null : subgraphId(parent),
        nodeIds: all.flatMap((s) => s.members).filter((m) => !subgraphs.has(m)),
        direction: null,
        ...colors.paint(
          all.flatMap((s) => s.classes),
          all.flatMap((s) => s.styles),
        ),
      };
    }),
  );
  const nodes = model.entities.map(
    (e): FlowNode => ({
      id: e.name,
      label: toPlainLabel(e.alias || e.name),
      shape: 'entity',
      labelPlace: toLabelPlace(source, e, statements),
      position: NOWHERE,
      mentions: mentions.filter((m) => m.id === e.name),
      ...colors.paint(['default', ...e.classes], e.styles),
      attributes: e.attributes.map(toAttribute),
      attributeRows: e.attributes.flatMap((a, i) => {
        const range = ranges.get(a.id);
        return range
          ? [
              {
                id: JSON.stringify([e.name, i]),
                written: source.slice(range.start, range.end),
                range,
              },
            ]
          : [];
      }),
    }),
  );
  const traitOf = (e: Pick<Entity, 'name' | 'classes' | 'styles'>) =>
    JSON.stringify([parentOf(e.name) ?? '', e.classes, e.styles]);
  const header = ast.children.find((s) => s.type === 'Header');
  const last = ast.children.findLast((s) => s.type !== 'Header');
  return {
    direction: model.direction,
    nodes,
    edges: toEdges(source, result),
    frames,
    statements: [],
    ...colors.unpainted(),
    er: {
      statements,
      traits: Object.fromEntries(model.entities.map((e) => [e.name, traitOf(e)])),
      blankTrait: traitOf({ name: '', classes: [], styles: [] }),
      hiddenLines: model.relationships.filter((r) => r.from.subgraph || r.to.subgraph).length,
    },
    lastStatement: last ? copyRange(last.range) : null,
    header: header ? copyRange(header.range) : null,
  };
}

// @trace SPEC-ER-001 SPEC-ER-002
/** ER 図を、フローチャートと同じ図のモデルにする。 */
export function parseErDiagram(source: string) {
  const result = parseEr(source);
  const graph = toGraph(source, result);
  // 見出しだけの本文も、図からはじめのエンティティを足せるようにする
  const isEmpty = graph.header && source.slice(graph.header.end).trim() === '';
  const diagnostics = isEmpty
    ? result.diagnostics.map((d) => ({ ...d, severity: 'warning' as const }))
    : result.diagnostics;
  return { graph, diagnostics };
}
