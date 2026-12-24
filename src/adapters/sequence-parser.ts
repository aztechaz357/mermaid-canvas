import { parseSequence, type SequenceStatementNode } from '@mermaid-js/diagram-sequence/language';
import { barsIn } from '../domain/activation.ts';
import type {
  ChainMention,
  EdgeKind,
  FlowEdge,
  FlowGraph,
  FlowNode,
  LabelPlace,
  NodeShape,
  Note,
  Range,
  SequenceFeature,
  SequenceFrame,
  SequenceStatement,
} from '../domain/graph.ts';
import { introduces, TITLE_KEY } from '../domain/sequence-box.ts';
import { text } from '../domain/text.ts';
import { copyRange, lockedLabel, lockedNote, toNoteLabel, toPlainLabel } from './mermaid-text.ts';

type Result = ReturnType<typeof parseSequence>;
type Participant = Result['model']['participants'][number];
type ModelStatements = Result['model']['statements'];
type ModelMessage = Extract<ModelStatements[number], { kind: 'message' }>;

const SHAPES: Readonly<Record<string, NodeShape>> = {
  participant: 'rectangle',
  actor: 'actor',
  database: 'cylinder',
};

/** 画面でそのまま描ける線。ほかは、近い線で描いて知らせる。 */
const LINES: Readonly<Record<string, EdgeKind>> = {
  solid: 'arrow',
  dotted: 'dotted',
  solid_open: 'line',
  dotted_open: 'dottedLine',
  solid_cross: 'cross',
  dotted_cross: 'dottedCross',
  solid_point: 'open',
  dotted_point: 'dottedOpen',
};

/** 折り返しの指定を除いた、文字だけの範囲。 */
function textRange(source: string, { start, end }: Range): Range {
  const prefix = /^\s*(?:(?:no)?wrap:\s*)?/i.exec(source.slice(start, end))?.[0] ?? '';
  return { start: start + prefix.length, end };
}

/** 枠の中も含めた、すべてのメッセージ。 */
function* messagesIn(statements: ModelStatements): Generator<ModelMessage> {
  for (const s of statements) {
    if (s.kind === 'message') yield s;
    if (s.kind === 'rect') yield* messagesIn(s.statements);
    if (s.kind === 'fragment') {
      for (const section of s.sections) yield* messagesIn(section.statements);
    }
  }
}

function toMention(id: string, range: Range): ChainMention {
  return { id, range: copyRange(range), idRange: copyRange(range) };
}

/** 枠か区切りの、始まりの行を読む。文字は `;` か行末まで続く。 */
function toFrame(source: string, { start }: Range, label: string): SequenceFrame {
  const line = /^(\w+)([ \t]*)((?:#\w+;|[^;\r\n])*)/.exec(source.slice(start));
  const [, word = '', space = '', rest = ''] = line ?? [];
  const at = start + word.length;
  const end = at + space.length + rest.trimEnd().length;
  const range = textRange(source, { start: at + space.length, end: Math.max(end, at) });
  return {
    word: word.toLowerCase(),
    title: toPlainLabel(label),
    labelPlace:
      label === ''
        ? { kind: 'absent', insertAt: at }
        : (lockedLabel(false, label) ?? { kind: 'written', range }),
    header: { start, end: label === '' ? at : end },
  };
}

/** 囲みの始まりの行を読む。色と見出しの間は空白だけ。`transparent` は、色がないのと同じ */
function toBoxFrame(source: string, { start }: Range, label: string, color?: string) {
  const frame = toFrame(source, { start, end: start }, label);
  const line = /^\w+((?:#\w+;|[^;\r\n])*)/.exec(source.slice(start))?.[1] ?? '';
  const wrap = '(?:(?:no)?wrap:\\s*)?';
  const written = color ? color.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : 'transparent(?![\\w-])';
  const [prefix = ''] = new RegExp(`^\\s*${wrap}(?:${written}\\s*)?${wrap}`, 'i').exec(line) ?? [];
  const from = start + 'box'.length;
  const range = { start: from + prefix.length, end: from + line.trimEnd().length };
  const end = from + (label === '' ? prefix.trimEnd().length : line.trimEnd().length);
  return {
    ...frame,
    ...(color ? { color } : {}),
    labelPlace:
      label === ''
        ? ({ kind: 'absent', insertAt: end } as const)
        : (lockedLabel(false, label) ?? ({ kind: 'written', range } as const)),
    header: { start, end },
  };
}

/** 題の文。`title: 文字` とも書ける */
function toTitleFrame(source: string, { start, end }: Range, label: string): SequenceFrame {
  const prefix = /^title\s*:?\s*/i.exec(source.slice(start, end))?.[0] ?? '';
  return {
    word: 'title',
    title: toPlainLabel(label).trim(),
    labelPlace:
      label.trim() === ''
        ? { kind: 'absent', insertAt: end }
        : (lockedLabel(false, label) ?? {
            kind: 'written',
            range: { start: start + prefix.length, end },
          }),
    header: { start, end },
  };
}

/** Mermaid と同じ数え方で、メッセージに番号を付ける。出していない間も数は進む。 */
function messageCounter() {
  let [next, step, isShown] = [1, 1, false];
  return {
    /** `autonumber 10 5` や `autonumber off`。0 は、書いていないのと同じ */
    set(s: { readonly start?: number; readonly step?: number; readonly visible: boolean }) {
      if (s.start) next = s.start;
      step = s.step || (s.start === undefined ? step : 1);
      isShown = s.visible;
    },
    take(): { readonly number?: string } {
      const now = next;
      // 小数の刻みで、0.30000000000000004 のような誤差を出さない
      next = Math.round((now + step) * 100) / 100;
      return isShown ? { number: String(now) } : {};
    },
  };
}

// @trace SPEC-SEQ-009
function readStatements(source: string, { model, ast }: Result) {
  const features = new Set<SequenceFeature>();
  const messages = new Map<string, FlowEdge>();
  /** 参加者の宣言の始まりの位置から、`as` の後ろの範囲 */
  const aliases = new Map<number, Range>();
  const sent = new Map([...messagesIn(model.statements)].map((m) => [m.ast, m]));
  const counter = messageCounter();
  let blocks = 0;

  const readBlock = (
    s: { readonly range: Range; readonly children: readonly SequenceStatementNode[] },
    kind: 'block' | 'section',
    parent: string,
    rest: string,
    frame?: SequenceFrame,
  ): SequenceStatement[] => {
    const key = `${parent}/${blocks++}`;
    const range = copyRange(s.range);
    const common = { kind, range, parent, key, refs: [], edgeId: null, rest, turns: [] };
    const own = frame ? { ...common, frame } : common;
    return [own, ...read(s.children, key)];
  };

  const read = (
    statements: readonly SequenceStatementNode[],
    parent: string,
  ): SequenceStatement[] =>
    statements.flatMap((s): SequenceStatement[] => {
      const range = copyRange(s.range);
      const rest = source.slice(range.start, range.end);
      const base = { range, parent, key: null, refs: [], edgeId: null, rest, turns: [] };
      switch (s.type) {
        case 'Header':
          return [];
        case 'Participant': {
          const isMoment = s.keyword === 'destroy' || s.create === true;
          if (isMoment) features.add('lifetime');
          if (s.alias) aliases.set(range.start, copyRange(s.alias.range));
          const refs = [toMention(s.name, s.nameRange)];
          return [{ ...base, refs, kind: isMoment ? 'moment' : 'participant' }];
        }
        case 'Message': {
          const refs = s.children.map((c) => toMention(c.name, c.range));
          const to = refs[1];
          if (!to) return [];
          const sign = source.slice(s.arrowRange.start, s.arrowRange.end);
          const { activation, central, arrow = '' } = sent.get(s.id) ?? {};
          const line = LINES[arrow];
          const starts = [
            ...(activation === 'activate' ? [s.to] : []),
            ...(central === 'to' || central === 'both' ? [s.to] : []),
            ...(central === 'from' || central === 'both' ? [s.from] : []),
          ];
          const turns = [
            ...starts.map((id) => ({ id, by: 1 })),
            ...(activation === 'deactivate' ? [{ id: s.from, by: -1 }] : []),
          ];
          if (!line || central) features.add('arrow');
          const start = source.indexOf(':', to.range.end) + 1;
          messages.set(s.id, {
            id: s.id,
            from: s.from,
            to: s.to,
            label: toPlainLabel(s.text),
            kind: line ?? (sign.includes('--') ? 'dotted' : 'arrow'),
            ...(line ? {} : { isOtherArrow: true as const }),
            labelPlace:
              s.text === ''
                ? { kind: 'absent', insertAt: range.end }
                : (lockedLabel(false, s.text) ?? {
                    kind: 'written',
                    range: textRange(source, { start, end: range.end }),
                  }),
            arrowRange: copyRange(s.arrowRange),
            ...counter.take(),
            ...(activation && { activation: activation === 'activate' ? 'start' : 'end' }),
          });
          return [{ ...base, kind: 'message', refs, edgeId: s.id, rest: sign, turns }];
        }
        case 'Note': {
          const refs = s.children.map((c) => toMention(c.name, c.range));
          const start = source.indexOf(':', refs.at(-1)?.range.end ?? range.end) + 1;
          const textAt = textRange(source, { start, end: range.end });
          const prefix = source.slice(start, textAt.start).trim().toLowerCase();
          const note: Note = {
            id: s.id,
            label: toNoteLabel(s.text),
            targets: refs.map((r) => r.id),
            side: s.placement,
            parent: null,
            wraps: prefix === 'wrap:',
            range,
            place: lockedNote(false, s.text) ?? {
              kind: 'place',
              range: s.text === '' ? { start: range.end, end: range.end } : textAt,
              before: s.text === '' ? ' ' : '',
              after: '',
            },
          };
          return [{ ...base, kind: 'note', refs, rest: `${s.placement} ${prefix}`, note }];
        }
        case 'Activation': {
          const refs = [toMention(s.participant, s.nameRange)];
          const turns = [{ id: s.participant, by: s.active ? 1 : -1 }];
          return [{ ...base, kind: 'activation', refs, turns }];
        }
        case 'Fragment':
          return readBlock(s, 'block', parent, s.fragment, toFrame(source, range, s.label));
        case 'Section': {
          const frame = toFrame(source, range, s.label);
          return readBlock(s, 'section', parent, frame.word, frame);
        }
        case 'Rect':
          return readBlock(s, 'block', parent, 'rect', {
            ...toFrame(source, range, s.color),
            labelPlace: {
              kind: 'locked',
              reason: text('Change the color in the code', '色は、コードで変えてください'),
            },
          });
        case 'Box':
          return readBlock(
            s,
            'block',
            parent,
            `box ${s.color ?? ''}`.trim(),
            toBoxFrame(source, range, s.label, s.color),
          );
        case 'Links':
        case 'Link':
        case 'Properties':
        case 'Details': {
          const refs = s.children.map((c) => toMention(c.name, c.range));
          return [{ ...base, kind: 'other', refs }];
        }
        case 'Autonumber':
          counter.set(s);
          return [{ ...base, kind: 'other' }];
        case 'Title':
          return [
            {
              ...base,
              kind: 'other',
              frame: toTitleFrame(source, range, s.text),
            },
          ];
        default:
          return [{ ...base, kind: 'other' }];
      }
    });
  const written = read(ast.children, '');
  // 題を何度も書いてあれば、最後のものが出る
  const shown = written.findLastIndex((s) => s.frame?.word === 'title');
  const statements = written.map((s, i) => (i === shown ? { ...s, key: TITLE_KEY } : s));
  const boxes = statements
    .filter((s) => s.frame?.word === 'box')
    .map((s, i) => ({
      key: s.key ?? '',
      members: model.participants.filter((p) => p.box === i).map((p) => p.id),
      isDrawn: (model.boxes[i]?.participants.length ?? 0) > 0,
    }));
  if (boxes.some((b) => !b.isDrawn)) features.add('box');
  if (barsIn(statements).some((b) => b.end === null)) features.add('activation');
  const edges = statements.flatMap((s) => messages.get(s.edgeId ?? '') ?? []);
  return { statements, edges, aliases, boxes, hidden: [...features] };
}

function toLabelPlace(
  source: string,
  { id, label }: Participant,
  { statements, aliases }: ReturnType<typeof readStatements>,
): LabelPlace {
  const own = statements.filter((s) => introduces(s) && s.refs.some((r) => r.id === id));
  const declared = own.filter((s) => s.kind === 'participant' || s.kind === 'moment');
  // 何度も宣言されていれば、最後に書いた文字が使われる
  const alias = declared.flatMap((s) => aliases.get(s.range.start) ?? []).at(-1);
  if (alias) {
    return lockedLabel(false, label) ?? { kind: 'written', range: textRange(source, alias) };
  }
  if (label !== id) {
    return {
      kind: 'locked',
      reason: text(
        'Change a name set with { } in the code',
        '{ } で付けた名前は、コードで変えてください',
      ),
    };
  }
  const place = declared[0] ?? own[0];
  if (!place)
    return {
      kind: 'locked',
      reason: text(
        'Could not find where this participant is written',
        'この参加者の書かれた場所が分かりません',
      ),
    };
  return { kind: 'absent', insertAt: place.range.end };
}

function toGraph(source: string, result: Result): FlowGraph {
  const { model, ast } = result;
  const read = readStatements(source, result);
  const { statements, edges, boxes, hidden } = read;
  const nodes = model.participants.map(
    (p): FlowNode => ({
      id: p.id,
      label: toPlainLabel(p.label),
      shape: SHAPES[p.kind] ?? 'other',
      labelPlace: toLabelPlace(source, p, read),
      position: { value: null, blocks: [], mixed: false },
      mentions: statements.flatMap((s) => s.refs.filter((r) => r.id === p.id)),
    }),
  );
  const header = ast.children.find((s) => s.type === 'Header');
  const last = ast.children.findLast((s) => s.type !== 'Header');
  return {
    direction: 'TB',
    nodes,
    edges,
    frames: [],
    statements: [],
    notes: statements.flatMap((s) => s.note ?? []),
    sequence: {
      statements,
      boxes,
      hidden,
      traits: Object.fromEntries(
        model.participants.map((p) => [
          p.id,
          JSON.stringify([p.kind, p.wrap, p.links, p.properties]),
        ]),
      ),
      lifetimes: model.participants.flatMap((p) => {
        const at = [p.createdBy, p.destroyedBy].map((id) => edges.findIndex((e) => e.id === id));
        return at.every((i) => i < 0) ? [] : [{ id: p.id, messages: at }];
      }),
    },
    lastStatement: last ? copyRange(last.range) : null,
    header: header ? copyRange(header.range) : null,
  };
}

// @trace SPEC-SEQ-001
/** シーケンス図を、参加者をノード、メッセージを矢印とした図のモデルにする。 */
export function parseSequenceDiagram(source: string) {
  const result = parseSequence(source);
  return { graph: toGraph(source, result), diagnostics: result.diagnostics };
}
