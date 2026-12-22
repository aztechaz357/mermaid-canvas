import { diagramStart, preprocess } from '@mermaid-js/core/preprocess';
import { type C4StatementNode, parseC4 } from '@mermaid-js/diagram-c4/language';
import type {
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
function labelPlace({ places, locked }: C4Item): LabelPlace {
  return places.label && !locked
    ? { kind: 'written', range: places.label }
    : {
        kind: 'locked',
        reason: text('Check the arguments in the code', '引数をコードで確認してください'),
      };
}

// @trace SPEC-C4-001 SPEC-C4-002 SPEC-C4-007
export function parseContainer(source: string) {
  const { ast, model, diagnostics, statements: written = [] } = parseC4(source);
  const statements = flatten(ast.children);
  const lookup = new Map(statements.map((s) => [s.id, s]));
  const seen = new Set<string>(),
    duplicates = new Set<string>();
  const references: string[] = [];
  const styledRelations: { from: string; to: string }[] = [];
  const settings = [model.title ?? '', model.accTitle, model.accDescr];
  const hidden: Text[] = [];
  let styles = false,
    extras = false,
    relations = false;
  for (const s of statements) {
    if (s.type === 'Style') {
      styles = true;
      settings.push(source.slice(s.range.start, s.range.end));
      const [a, b] = s.args;
      if (a && /Element/i.test(s.macro)) references.push(a.value);
      if (a && b && /Rel/i.test(s.macro)) {
        references.push(a.value, b.value);
        styledRelations.push({ from: a.value, to: b.value });
      }
    } else if (s.type !== 'Relation') {
      if (seen.has(s.alias)) duplicates.add(s.alias);
      seen.add(s.alias);
    }
    extras ||= s.args.some((a) => a.markdown || ['tags', 'link', 'sprite'].includes(a.name ?? ''));
  }
  const ids = new Set(model.elements.map((e) => e.alias));
  // 引数が足りない Rel は文の一覧には残るが、構文木からは省かれる。
  const starts = new Set(statements.map((s) => s.range.start));
  function checkSkipped(rows: typeof written) {
    for (const row of rows) {
      if (row.kind === 'relation' && !starts.has(row.range.start)) {
        relations = true;
        const raw = source.slice(row.range.start, row.range.end);
        for (const id of ids) if (raw.includes(id)) references.push(id);
      }
      if (row.children) checkSkipped(row.children);
    }
  }
  checkSkipped(written);
  const frameIds = model.boundaries.map((b) => (ids.has(b.alias) ? `\nc4:${b.alias}` : b.alias));
  const boundaries: { id: string; range: Range; locked: boolean }[] = [];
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
    });
    boundaries.push({ id, range: copyRange(s.range), locked: duplicates.has(b.alias) });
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
      references.push(e.from, e.to);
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
    hidden.push(text('Custom colors and layout are omitted', '色や配置の指定は反映されません'));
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
    header: header ? copyRange(header.range) : null,
    lastStatement: last && last !== header ? copyRange(last.range) : null,
    c4: { boundaries, settings, references, styledRelations, hidden },
  };
  return { graph, diagnostics };
}
