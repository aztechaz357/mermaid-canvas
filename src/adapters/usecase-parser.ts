import { diagramStart, preprocess } from '@mermaid-js/core/preprocess';
import {
  detectUsecase as detect,
  parseUsecase,
  type UsecaseBoundaryNode,
  type UsecaseElementNode,
} from '@mermaid-js/diagram-usecase/language';
import type {
  EndMark,
  FlowEdge,
  FlowGraph,
  FlowNode,
  Frame,
  FramePlace,
  LabelPlace,
  Range,
  TextPlace,
  UsecaseArrow,
  UsecaseMention,
  UsecaseStatement,
} from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { copyRange, lockedLabel, toPlainLabel } from './mermaid-text.ts';
import { paintReader } from './node-paint.ts';

export function detectUsecase(source: string): boolean {
  return detect(source.slice(diagramStart(source, preprocess(source))));
}

/** 引用符で囲まれていれば、引用符も含める。 */
function withQuotes(source: string, { start, end }: Range): Range {
  return source[start - 1] === '"' && source[end] === '"'
    ? { start: start - 1, end: end + 1 }
    : { start, end };
}

/** Mermaid の範囲は、前に書いた `actor` を含まない。 */
function toMention(source: string, m: UsecaseElementNode): UsecaseMention {
  const keyword =
    m.kind === 'actor' ? /(?<!\w)actor[ \t]+$/.exec(source.slice(0, m.range.start)) : null;
  return {
    id: m.name,
    range: { start: keyword?.index ?? m.range.start, end: m.range.end },
    name: withQuotes(source, m.nameRange),
    label: m.labelRange ? withQuotes(source, m.labelRange) : null,
    declares: m.declares,
  };
}

/** 線の先の形。矢印は `kind` だけで描けるので、ほかの形のときだけ返す。 */
const MARKS: Partial<Record<UsecaseArrow, { start: EndMark; end: EndMark }>> = {
  reversedPoint: { start: 'dependency', end: 'none' },
  circle: { start: 'none', end: 'dot' },
  reversedCircle: { start: 'dot', end: 'none' },
  cross: { start: 'none', end: 'cross' },
  reversedCross: { start: 'cross', end: 'none' },
  generalization: { start: 'none', end: 'extension' },
};

function lookOf(arrow: UsecaseArrow): Pick<FlowEdge, 'kind' | 'relation'> {
  if (arrow === 'point') return { kind: 'arrow' };
  if (arrow === 'include' || arrow === 'extend') return { kind: 'dotted' };
  const marks = MARKS[arrow];
  return {
    kind: 'line',
    ...(marks ? { relation: { ...marks, dotted: false, startText: '', endText: '' } } : {}),
  };
}

/** `systemBoundary s[題]@{ … }` の見出し。1 行で書かれていなければ `null` */
function boundaryPlace(
  source: string,
  node: UsecaseBoundaryNode,
  { label, isMarkdown }: { label: string; isMarkdown: boolean },
): FramePlace | null {
  if (!node.endRange) return null;
  const name = withQuotes(source, node.nameRange);
  const lineEnd = name.end + source.slice(name.end).search(/\r?\n|$/);
  const rest = source.slice(name.end, lineEnd);
  if (rest.includes('@{') && !rest.includes('}')) return null;
  const written = /^([ \t]*[[(][ \t]*)("[^"]*"|[^\])]*?)[ \t]*[\])]/.exec(rest);
  const place = ((): TextPlace => {
    const locked = lockedLabel(isMarkdown, label);
    if (locked?.kind === 'locked') return locked;
    if (written) {
      const [, open = '', inner = ''] = written;
      const start = name.end + open.length;
      return {
        kind: 'place',
        range: { start, end: start + inner.length },
        before: '',
        after: '',
      };
    }
    // 引用符だけの名前は、題を付けられないので、同じ ID の書き方にする
    const isQuoted = source[name.start] === '"';
    return {
      kind: 'place',
      range: isQuoted ? name : { start: name.end, end: name.end },
      before: `${isQuoted ? node.id.replace(/^boundary:|@\d+$/g, '') : ''}[`,
      after: ']',
    };
  })();
  const last = node.children.at(-1);
  return {
    header: { start: node.range.start, end: name.end + rest.trimEnd().length },
    close: copyRange(node.endRange),
    directions: [],
    last: last ? toMention(source, last).range : null,
    title: place,
  };
}

const wordOf = (statement: string) => /^(?:note|class|style)\b/.exec(statement)?.[0] ?? '@{ }';

// @trace SPEC-USECASE-001 SPEC-USECASE-002 SPEC-USECASE-007
export function parseUsecaseDiagram(source: string) {
  const { ast, model, diagnostics } = parseUsecase(source);
  const jsonIds = new Set(model.jsonTables.map((t) => t.id));
  const statements: UsecaseStatement[] = [];
  const settings: string[] = [];
  const boundaries = new Map<string, UsecaseBoundaryNode[]>();
  for (const s of ast.children) {
    if (s.type === 'Header') continue;
    if (s.type === 'Element') {
      const mention = toMention(source, s);
      const { range } = mention;
      statements.push({ kind: 'declare', range, parent: null, mentions: [mention] });
    } else if (s.type === 'Relation') {
      const mentions = s.children.map((c) => toMention(source, c));
      const range = {
        start: Math.min(s.range.start, mentions[0]?.range.start ?? 0),
        end: s.range.end,
      };
      const targets = [s.source, s.target];
      statements.push(
        targets.some((id) => jsonIds.has(id))
          ? {
              kind: 'reference',
              range,
              word: 'json',
              targets,
              mentions: mentions.filter((m) => !jsonIds.has(m.id)),
            }
          : { kind: 'relation', range, edgeId: s.id, mentions },
      );
    } else if (s.type === 'Boundary') {
      const id = model.boundaries.find((b) => b.id === s.name || b.astId === s.id)?.id ?? s.name;
      boundaries.set(id, [...(boundaries.get(id) ?? []), s]);
      for (const c of s.children) {
        const mention = toMention(source, c);
        const { range } = mention;
        statements.push({ kind: 'declare', range, parent: id, mentions: [mention] });
      }
    } else {
      const range = copyRange(s.range);
      const written = source.slice(range.start, range.end);
      settings.push(written);
      const targets = s.type === 'Note' ? [s.target] : 'refs' in s ? s.refs : [];
      if (targets.length > 0)
        statements.push({ kind: 'reference', range, word: wordOf(written), targets, mentions: [] });
    }
  }

  const mentions = Map.groupBy(
    statements.flatMap((s) => s.mentions),
    (m) => m.id,
  );
  const elements = [
    ...model.actors.map((a) => ({ ...a, look: 'actor' as const })),
    // 楕円は、丸を横に長くして描く
    ...model.useCases.map((u) => ({
      ...u,
      look: u.shape === 'rect' ? ('rectangle' as const) : ('circle' as const),
    })),
  ];
  // 本文に現れた順に並べる
  const order = [...mentions.keys()];
  elements.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const colors = paintReader(model.classDefs);
  const nodes = elements.map((e): FlowNode => {
    const own = mentions.get(e.id) ?? [];
    const named = own.find((m) => m.label);
    const [first] = own;
    const place: LabelPlace = named?.label
      ? { kind: 'written', range: named.label }
      : { kind: 'absent', insertAt: first?.name.end ?? 0 };
    return {
      id: e.id,
      label: toPlainLabel(e.label),
      shape: e.look,
      ...colors.paint(['default', ...e.classes], e.styles),
      labelPlace: lockedLabel(e.labelType === 'markdown', e.label) ?? place,
      position: { value: null, blocks: [], mixed: false },
      mentions: own.map((m) => ({ range: m.range, idRange: m.name })),
    };
  });

  const written = new Map(
    ast.children.flatMap((s) => (s.type === 'Relation' ? [[s.id, s] as const] : [])),
  );
  const edges = model.relationships.flatMap((r): FlowEdge[] => {
    const s = written.get(r.astId);
    if (!s || jsonIds.has(r.source) || jsonIds.has(r.target)) return [];
    const arrow: UsecaseArrow = r.type === 'association' ? r.arrowType : r.type;
    const isFixed = arrow === 'include' || arrow === 'extend';
    const range = s.labelRange ? withQuotes(source, s.labelRange) : null;
    const locked: LabelPlace = {
      kind: 'locked',
      reason: text(
        'Include, extend and generalization arrows cannot have their own text',
        '包含（include）・拡張（extend）・汎化の線には、文字を付けられません',
      ),
    };
    const place: LabelPlace = range
      ? { kind: 'written', range }
      : { kind: 'absent', insertAt: s.arrowRange.start };
    return [
      {
        id: s.id,
        from: r.source,
        to: r.target,
        label: isFixed ? `«${arrow}»` : toPlainLabel(r.label ?? ''),
        labelPlace:
          r.type === 'association'
            ? (lockedLabel(r.labelType === 'markdown', r.label ?? '') ?? place)
            : locked,
        arrowRange: copyRange(s.arrowRange),
        length: r.minlen,
        usecase: { arrow, name: r.explicitId ? r.id : null },
        ...lookOf(arrow),
      },
    ];
  });

  const frames = model.boundaries.map((b): Frame => {
    const isMarkdown = b.labelType === 'markdown';
    const [only, again] = boundaries.get(b.id) ?? [];
    const place = only && !again && boundaryPlace(source, only, { label: b.label, isMarkdown });
    return {
      id: b.id,
      kind: 'boundary',
      title: toPlainLabel(b.label),
      parent: null,
      nodeIds: b.members,
      direction: null,
      ...(place ? { place } : {}),
      ...colors.paint(['default', ...b.classes], b.styles),
    };
  });

  const { actors, useCases, relationships } = model;
  const labelled = [...actors, ...useCases, ...model.boundaries, ...relationships, ...model.notes];
  const hidden = (
    [
      [
        actors.some((a) => a.type !== 'normal'),
        text(
          'Actor types and icons are shown as an ordinary actor',
          'アクターの種類とアイコンは、ふつうの人の絵で出ます',
        ),
      ],
      [
        [...actors, ...useCases].some((e) => e.business),
        text('The business slash is not shown', 'business の斜線は出ません'),
      ],
      [
        [...actors, ...useCases].some((e) => e.stereotype),
        text('Stereotypes such as <<name>> are not shown', '<<名前>> の種類は出ません'),
      ],
      [
        model.boundaries.some((b) => b.type === 'package'),
        text(
          'Boundaries of type package are shown as an ordinary frame',
          'package の境界は、ふつうの枠で出ます',
        ),
      ],
      [model.notes.length > 0, text('Notes are not shown', 'メモ（note）は出ません')],
      [
        model.jsonTables.length > 0,
        text(
          'JSON nodes and lines connected to them are not shown',
          'JSON ノードと、それにつながる線は出ません',
        ),
      ],
      [
        relationships.some((r) => r.animate),
        text('Animations are not shown', '動きの指定は出ません'),
      ],
      [
        labelled.some((e) => e.labelType === 'markdown'),
        text('Markdown text is shown as plain text', 'Markdown の文字は、飾らずに出ます'),
      ],
      [
        !!(model.title || model.accTitle || model.accDescr),
        text(
          'The title and accessibility descriptions are kept in the code',
          '題と読み上げ用の説明は、コードにだけ残ります',
        ),
      ],
    ] satisfies [boolean, Text][]
  ).flatMap(([isUsed, note]) => (isUsed ? [note] : []));

  const header = ast.children.find((s) => s.type === 'Header');
  const last = ast.children.at(-1);
  const graph: FlowGraph = {
    direction: model.direction,
    nodes,
    edges,
    frames,
    statements: [],
    header: header ? copyRange(header.range) : null,
    lastStatement: last && last !== header ? copyRange(last.range) : null,
    ...colors.unpainted(relationships.some((r) => r.classes.length > 0 || r.styles.length > 0)),
    usecase: {
      statements,
      settings,
      traits: Object.fromEntries(
        [...actors, ...useCases, ...model.boundaries].map(
          ({
            astId: _,
            id,
            label: _label,
            parentId: _parent,
            members: _members,
            ...rest
          }: {
            astId: string;
            id: string;
            label: string;
            parentId?: string;
            members?: string[];
          }) => [id, JSON.stringify(rest)],
        ),
      ),
      hidden,
    },
  };
  return { graph, diagnostics };
}
