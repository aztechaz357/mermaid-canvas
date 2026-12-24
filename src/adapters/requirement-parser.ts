import { parseRequirement } from '@mermaid-js/diagram-requirement/language';
import type {
  FlowEdge,
  FlowGraph,
  FlowNode,
  Range,
  RelationWord,
  RequirementBox,
  RequirementField,
  RequirementKind,
  RequirementName,
  RequirementStatement,
} from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { copyRange, lockedLabel, toPlainLabel } from './mermaid-text.ts';

type Result = ReturnType<typeof parseRequirement>;
type Statement = Result['ast']['children'][number];
type BoxNode = Extract<Statement, { type: 'Requirement' | 'Element' }>;
type Written = BoxNode['name'];

const KINDS: Readonly<Record<string, RequirementKind>> = {
  Requirement: 'requirement',
  'Functional Requirement': 'functionalRequirement',
  'Interface Requirement': 'interfaceRequirement',
  'Performance Requirement': 'performanceRequirement',
  'Physical Requirement': 'physicalRequirement',
  'Design Constraint': 'designConstraint',
};
const KIND_WORDS = new Map(Object.values(KINDS).map((k) => [k.toLowerCase(), k]));

/** 引用符の中を逆引用符で囲むと、Markdown になる */
const isMarkdown = (source: string, { start, end }: Range) =>
  /^"`[\s\S]*`"$/.test(source.slice(start, end));

const toName = ({ text: written, range }: Written): RequirementName => ({
  label: toPlainLabel(written),
  range: copyRange(range),
});

/** 同じ名前の要求がある要素の ID。名前には引用符を書けないので、ほかの ID と重ならない */
const shadowedId = (name: string) => `element "${name}"`;

function lockOf(source: string, range: Range, value: string): Text | null {
  const place = lockedLabel(isMarkdown(source, range), value);
  return place?.kind === 'locked' ? place.reason : null;
}

function toBox(source: string, s: BoxNode, nodeId: string | null): RequirementStatement {
  const range = copyRange(s.range);
  const written = s.type === 'Element' ? 'element' : s.keyword;
  return {
    kind: 'box',
    range,
    nodeId,
    type:
      s.type === 'Element' ? 'element' : (KIND_WORDS.get(written.toLowerCase()) ?? 'requirement'),
    keyword: { start: range.start, end: range.start + written.length },
    name: toName(s.name),
    open: (s.bodyRange?.start ?? range.end - 1) + 1,
    fields: s.fields.map((f) => ({
      key: f.key,
      range: { start: f.keyRange.start, end: f.valueRange.end },
      value: copyRange(f.valueRange),
      locked: lockOf(source, f.valueRange, f.value),
    })),
  };
}

const referenceWord = (statement: string) => /^(?:class|style)\b/.exec(statement)?.[0] ?? ':::';

/** 関係の、両端の名前の間にある矢印。 */
function arrowBetween(source: string, a: Range, b: Range): Range {
  const [left, right] = a.start < b.start ? [a, b] : [b, a];
  const gap = source.slice(left.end, right.start);
  const start = left.end + gap.length - gap.trimStart().length;
  return { start, end: start + gap.trim().length };
}

/** 書いてある項目だけを、選ぶ欄と同じ言葉で持つ。 */
function toFields(values: Partial<Record<RequirementField, string>>): RequirementBox['fields'] {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([, value]) => value !== '')
      .map(([key, value]) => [
        key,
        key === 'risk' || key === 'verifyMethod' ? value.toLowerCase() : toPlainLabel(value),
      ]),
  );
}

// @trace SPEC-REQUIREMENT-001 SPEC-REQUIREMENT-002 SPEC-REQUIREMENT-007
/** 要求図を、ほかの図と同じ図のモデルにする。Mermaid と同じく、要求を先に並べる。 */
export function parseRequirementDiagram(source: string) {
  const { ast, model, diagnostics } = parseRequirement(source);
  const requirementNames = new Set(model.requirements.map((r) => r.name));
  const boxes = [
    ...model.requirements.map((box) => ({
      box,
      id: box.name,
      shape: 'requirement' as const,
      requirement: {
        kind: KINDS[box.kind] ?? ('requirement' as const),
        fields: toFields({
          id: box.requirementId,
          text: box.text,
          risk: box.risk,
          verifyMethod: box.verifyMethod,
        }),
      },
    })),
    ...model.elements.map((box) => ({
      box,
      id: requirementNames.has(box.name) ? shadowedId(box.name) : box.name,
      shape: 'element' as const,
      requirement: {
        kind: 'element' as const,
        fields: toFields({ type: box.type, docRef: box.docRef }),
      },
    })),
  ];
  const nodeIds = new Map(boxes.map(({ box, id }) => [box.ast, id]));
  const nodes = boxes.map(
    ({ box, id, shape, requirement }): FlowNode => ({
      id,
      label: toPlainLabel(box.name),
      shape,
      requirement,
      labelPlace: lockedLabel(isMarkdown(source, box.nameRange), box.name) ?? {
        kind: 'written',
        range: copyRange(box.nameRange),
      },
      position: { value: null, blocks: [], mixed: false },
      mentions: [{ range: copyRange(box.range), idRange: copyRange(box.nameRange) }],
    }),
  );

  const relations = new Map(model.relations.map((r) => [r.ast, r]));
  const drawn = (id: string) => {
    const r = relations.get(id);
    const [from, to] = [nodeIds.get(r?.from ?? ''), nodeIds.get(r?.to ?? '')];
    return r && from !== undefined && to !== undefined ? { from, to, word: r.kind } : null;
  };
  const statements: RequirementStatement[] = [];
  const edges: FlowEdge[] = [];
  const settings: string[] = [];
  for (const s of ast.children) {
    const range = copyRange(s.range);
    if (s.type === 'Requirement' || s.type === 'Element')
      statements.push(toBox(source, s, nodeIds.get(s.id) ?? null));
    else if (s.type === 'Relation') {
      const word = s.kind as RelationWord;
      const ends = drawn(s.id);
      const [from, to] = [toName(s.src), toName(s.dst)];
      statements.push({ kind: 'relation', range, edgeId: ends ? s.id : null, word, from, to });
      if (!ends) continue;
      const isContains = word === 'contains';
      edges.push({
        id: s.id,
        from: ends.from,
        to: ends.to,
        label: `«${word}»`,
        requirement: word,
        kind: isContains ? 'line' : 'dottedOpen',
        labelPlace: {
          kind: 'locked',
          reason: text(
            'Relations have no text of their own. Choose the kind instead',
            '関係に別の文字は付けられません。種類を選んでください',
          ),
        },
        arrowRange: arrowBetween(source, from.range, to.range),
        ...(isContains
          ? {
              relation: {
                ...{ start: 'containment', end: 'none', dotted: false },
                ...{ startText: '', endText: '' },
              } as const,
            }
          : {}),
      });
    } else if (s.type !== 'Header') {
      const targets = 'targets' in s ? (s.targets ?? []).map(toName) : [];
      const written = source.slice(range.start, range.end);
      const start = targets[0]?.range.start ?? range.end;
      const end = targets.at(-1)?.range.end ?? range.end;
      // 指す相手は、名前を変えると変わるので、別に比べる
      settings.push(source.slice(range.start, start) + source.slice(end, range.end));
      if (targets.length > 0)
        statements.push({ kind: 'reference', range, word: referenceWord(written), targets });
    }
  }

  const all = [...model.requirements, ...model.elements];
  const hidden = (
    [
      [
        model.classes.length > 0 ||
          all.some((b) => b.styles.length > 0 || b.classes.some((c) => c !== 'default')),
        text('Custom colors are not shown', '色の指定は出ません'),
      ],
      [
        all.some((b) => b.markdown?.length),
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
  const last = ast.children.findLast((s) => s.type !== 'Header');
  const graph: FlowGraph = {
    direction: model.direction,
    nodes,
    edges,
    frames: [],
    statements: [],
    requirement: {
      statements,
      traits: Object.fromEntries(
        boxes.map(({ box, id }) => [id, JSON.stringify([box.classes, box.styles])]),
      ),
      settings,
      hidden,
    },
    lastStatement: last ? copyRange(last.range) : null,
    header: header ? copyRange(header.range) : null,
  };
  return { graph, diagnostics };
}
