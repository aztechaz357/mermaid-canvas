import { diagramStart, preprocess } from '@mermaid-js/core/preprocess';
import { type C4StatementNode, parseC4 } from '@mermaid-js/diagram-c4/language';
import type {
  C4Boundary,
  C4Field,
  C4Item,
  FlowEdge,
  FlowGraph,
  FlowNode,
  Frame,
  LabelPlace,
  Range,
} from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { copyRange, toPlainLabel } from './mermaid-text.ts';
import { paintReader } from './node-paint.ts';

export function detectContainer(source: string) {
  return /^C4Container\b/.test(source.slice(diagramStart(source, preprocess(source))));
}

type Statement = Exclude<C4StatementNode, { type: 'Style' }>;
function flatten(nodes: C4StatementNode[]): C4StatementNode[] {
  return nodes.flatMap((n) => (n.type === 'Boundary' ? [n, ...flatten(n.children)] : [n]));
}

// 名前付き引数は $name = の後だけを書き換える。位置引数の並びはマクロによって異なる。
function item(
  source: string,
  s: Statement,
  fields: { techn?: string; descr?: string },
  duplicate: boolean,
): C4Item {
  const places: Partial<Record<C4Field, Range>> = {};
  const first = s.type === 'Relation' ? 2 : 1;
  const order: C4Field[] =
    s.type === 'Relation' || /^(Container|Component)/i.test(s.macro)
      ? ['label', 'techn', 'descr']
      : ['label', 'descr'];
  let locked = duplicate;
  for (const [i, arg] of s.args.entries()) {
    const key = arg.name ?? order[i - first];
    if (key !== 'label' && key !== 'techn' && key !== 'descr') continue;
    if (places[key] || arg.markdown) locked = true;
    const { start, end } = arg.range;
    const raw = source.slice(start, end);
    const prefix = arg.name ? /^\$[^=]+=\s*/.exec(raw)?.[0] : '';
    if (prefix === undefined) locked = true;
    places[key] = { start: start + (prefix?.length ?? 0), end };
  }
  return {
    macro: s.macro,
    range: copyRange(s.range),
    places,
    locked,
    techn: toPlainLabel(fields.techn ?? ''),
    descr: toPlainLabel(fields.descr ?? ''),
  };
}
/** `UpdateElementStyle` の、色の引数。名前を書かなければ、この順に並ぶ */
const COLOR_ORDER = ['bgColor', 'fontColor', 'borderColor'];
const COLORS: Readonly<Record<string, string>> = {
  bgColor: 'fill',
  fontColor: 'color',
  borderColor: 'stroke',
};
/** `UpdateElementStyle` で付けた色を、ほかの図と同じ書き方にする。 */
const stylesOf = (e: { bgColor?: string; borderColor?: string; fontColor?: string }) => [
  ...(e.bgColor ? [`fill:${e.bgColor}`] : []),
  ...(e.borderColor ? [`stroke:${e.borderColor}`] : []),
  ...(e.fontColor ? [`color:${e.fontColor}`] : []),
];
function labelPlace({ places, locked }: Pick<C4Item, 'places' | 'locked'>): LabelPlace {
  return places.label && !locked
    ? { kind: 'written', range: places.label }
    : {
        kind: 'locked',
        reason: text('Check the arguments in the code', '引数をコードで確認してください'),
      };
}

/** 境界の 1 行目。引数の後と `{` の間にコメントがあれば、消せないので `null` にする。 */
function headerOf(source: string, s: Extract<Statement, { type: 'Boundary' }>): Range | null {
  const at = s.args.at(-1)?.range.end ?? s.range.end;
  const rest = /^\s*\)\s*\{/.exec(source.slice(at, s.range.end))?.[0];
  const end = at + (rest?.length ?? 0);
  const isSplit = /\n[ \t]*%%/.test(source.slice(s.range.start, end));
  return rest === undefined || isSplit ? null : { start: s.range.start, end };
}
function boundaryLabel(
  source: string,
  s: Extract<Statement, { type: 'Boundary' }>,
): Pick<C4Boundary, 'label' | 'rest'> {
  const { places, locked } = item(source, s, {}, false);
  const [alias] = s.args;
  const isLabel = (r: Range) => !!places.label && r.end === places.label.end;
  return {
    label:
      places.label || locked || !alias
        ? labelPlace({ places, locked })
        : { kind: 'absent', insertAt: alias.range.end },
    rest: JSON.stringify(
      s.args.filter((a) => !isLabel(a.range)).map((a) => source.slice(a.range.start, a.range.end)),
    ),
  };
}

// @trace SPEC-C4-001 SPEC-C4-002 SPEC-C4-007 SPEC-C4-009 SPEC-C4-010
export function parseContainer(source: string) {
  const { ast, model, diagnostics, statements: written = [] } = parseC4(source);
  const statements = flatten(ast.children);
  const lookup = new Map(statements.map((s) => [s.id, s]));
  const seen = new Set<string>(),
    duplicates = new Set<string>();
  const references: string[] = [];
  /** 別名と、それを指す文 */
  const uses: { alias: string; range: Range }[] = [];
  const refer = (range: Range, ...aliases: string[]) => {
    references.push(...aliases);
    uses.push(...aliases.map((alias) => ({ alias, range: copyRange(range) })));
  };
  const styledRelations: { from: string; to: string }[] = [];
  const settings = [model.title ?? '', model.accTitle, model.accDescr];
  const hidden: Text[] = [];
  const colors = paintReader();
  let styles = false,
    extras = false,
    relations = false;
  for (const s of statements) {
    if (s.type === 'Style') {
      for (const [i, { name, value }] of s.args.entries()) {
        if (i === 0 && !name) continue;
        const property = /Element/i.test(s.macro) && COLORS[name ?? COLOR_ORDER[i - 1] ?? ''];
        // 使えない値は図のモデルに残らないので、ここで読んで知らせる
        if (property) colors.paint([], value ? [`${property}:${value}`] : []);
        else styles ||= name !== 'elementName';
      }
      settings.push(source.slice(s.range.start, s.range.end));
      const [a, b] = s.args;
      if (a && /Element/i.test(s.macro)) refer(s.range, a.value);
      if (a && b && /Rel/i.test(s.macro)) {
        refer(s.range, a.value, b.value);
        styledRelations.push({ from: a.value, to: b.value });
      }
    } else if (s.type !== 'Relation') {
      if (seen.has(s.alias)) duplicates.add(s.alias);
      seen.add(s.alias);
    }
    extras ||= s.args.some((a) => a.markdown || ['tags', 'link', 'sprite'].includes(a.name ?? ''));
  }
  const ids = new Set(model.elements.map((e) => e.alias));
  const aliases = new Set([...ids, ...model.boundaries.map((b) => b.alias)]);
  // 引数が足りない Rel は文の一覧には残るが、構文木からは省かれる。
  const starts = new Set(statements.map((s) => s.range.start));
  function checkSkipped(rows: typeof written) {
    for (const row of rows) {
      if (row.kind === 'relation' && !starts.has(row.range.start)) {
        relations = true;
        const raw = source.slice(row.range.start, row.range.end);
        for (const id of aliases) if (raw.includes(id)) refer(row.range, id);
      }
      if (row.children) checkSkipped(row.children);
    }
  }
  checkSkipped(written);
  const frameIds = model.boundaries.map((b) => (ids.has(b.alias) ? `\nc4:${b.alias}` : b.alias));
  const boundaries: Omit<C4Boundary, 'usedAt'>[] = [];
  const frames: Frame[] = [];
  for (const [i, b] of model.boundaries.entries()) {
    const s = lookup.get(b.ast);
    if (s?.type !== 'Boundary') continue;
    const id = frameIds[i] ?? b.alias;
    frames.push({
      id,
      title: toPlainLabel(b.label || b.alias),
      kind: 'c4',
      parent: frameIds[b.parent] ?? null,
      direction: null,
      nodeIds: model.elements.filter((e) => e.parent === i).map((e) => e.alias),
      ...colors.paint([], stylesOf(b)),
    });
    boundaries.push({
      id,
      alias: b.alias,
      macro: s.macro,
      range: copyRange(s.range),
      header: headerOf(source, s),
      ...boundaryLabel(source, s),
      // 同じ別名の要素は、別のものとして扱われる
      locked: statements.filter((o) => o.type === 'Boundary' && o.alias === b.alias).length > 1,
    });
    extras ||= !!(b.extra.length || b.link || b.tags || b.sprite || b.descr || b.nodeKind);
  }
  const nodes: FlowNode[] = [];
  for (const e of model.elements) {
    const s = lookup.get(e.ast);
    if (s?.type !== 'Element') continue;
    const c4 = item(source, s, e, duplicates.has(e.alias));
    const shape = e.kind.endsWith('person')
      ? 'actor'
      : e.kind.endsWith('_db')
        ? 'cylinder'
        : e.kind.endsWith('system')
          ? 'rectangle'
          : 'rounded';
    nodes.push({
      id: e.alias,
      shape,
      label: toPlainLabel(e.label),
      ...colors.paint([], stylesOf(e)),
      labelPlace: labelPlace(c4),
      c4,
      position: { value: null, blocks: [], mixed: false },
      mentions: [],
    });
    extras ||= !!(e.extra.length || e.sprite || e.tags || e.link || e.type);
  }
  const edges: FlowEdge[] = [];
  for (const e of model.relations) {
    const s = lookup.get(e.ast);
    if (s?.type !== 'Relation') continue;
    if (!ids.has(e.from) || !ids.has(e.to)) {
      refer(s.range, e.from, e.to);
      relations = true;
      continue;
    }
    const c4 = item(source, s, e, false);
    edges.push({
      id: s.id,
      from: e.from,
      to: e.to,
      kind: 'arrow',
      label: toPlainLabel(e.label),
      c4,
      labelPlace: labelPlace(c4),
      arrowRange: c4.range,
    });
    relations ||= e.kind !== 'rel';
    extras ||= !!(e.extra.length || e.sprite || e.tags || e.link);
  }
  if (styles || model.direction)
    hidden.push(
      text('Colors of lines and layout settings are omitted', '線の色や配置の指定は反映されません'),
    );
  if (model.title || model.accTitle || model.accDescr)
    hidden.push(
      text(
        'The title and accessibility descriptions are kept in the code',
        '題と読み上げ用の説明はコードに残ります',
      ),
    );
  if (extras)
    hidden.push(
      text(
        'Check decoration, links and extra fields in the code',
        '装飾・リンク・追加の欄はコードで確認してください',
      ),
    );
  if (relations)
    hidden.push(
      text(
        'Only Rel between elements is drawn exactly. Check other relations in Mermaid',
        '要素間の Rel 以外の関係は省略または通常の矢印で表示します',
      ),
    );
  if (duplicates.size)
    hidden.push(
      text('Check duplicate aliases in the code', '重複した別名をコードで確認してください'),
    );
  const header = written.find((s) => s.kind === 'header');
  const last = written.at(-1);
  const graph: FlowGraph = {
    direction: 'LR',
    nodes,
    edges,
    frames,
    statements: [],
    ...colors.unpainted(),
    header: header ? copyRange(header.range) : null,
    lastStatement: last && last !== header ? copyRange(last.range) : null,
    c4: {
      boundaries: boundaries.map((b) => ({
        ...b,
        // 同じ別名の要素があれば、関係はそちらを指す
        usedAt: ids.has(b.alias) ? null : (uses.find((u) => u.alias === b.alias)?.range ?? null),
      })),
      duplicates: [...duplicates],
      statements: statements.map((s) => copyRange(s.range)),
      settings,
      references,
      styledRelations,
      hidden,
    },
  };
  return { graph, diagnostics };
}
