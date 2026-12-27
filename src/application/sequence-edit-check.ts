import { endOfStarted, openTurns, withActivation } from '../domain/activation.ts';
import type { FlowGraph, SequenceStatement } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import { withArrow } from '../domain/message-arrow.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';
import { isBox, isTitle, planBox, TITLE_KEY } from '../domain/sequence-box.ts';
import {
  isRemoved,
  type MoveMessage,
  pulledEnd,
  reorderMessage,
  reorderParticipant,
  resolvePlace,
} from '../domain/sequence-edit.ts';
import { planFrameEdit } from '../domain/sequence-frame.ts';

/** 比べるための、文の中身。`edgeId` と `key` は操作の前だけで使う */
type Fact = Pick<SequenceStatement, 'kind' | 'key' | 'parent' | 'edgeId'> & {
  rest: string;
  ids: readonly string[];
  label: string;
  /** `edgeId` と同じく、操作の前だけで使う */
  noteId: string | null;
};
type Person = { readonly id: string; label: string; readonly traits: string };
/** どちらも、並んでいる順番も比べる */
type Facts = {
  people: Person[];
  statements: Fact[];
  /** 囲みごとの、中にいる参加者。並びは本文の順 */
  boxes: (readonly string[])[];
  title: string;
};

const TRAITS = { rectangle: 'participant', actor: 'actor' } as const;

/** 枠の `key` は本文での位置で決まるので、現れた順の番号に直して比べる。 */
function placesOf(statements: readonly SequenceStatement[]): Map<string, string> {
  const keys = statements.flatMap((s) => (isTitle(s) ? [] : (s.key ?? [])));
  return new Map([['', ''], ...keys.map((key, i): [string, string] => [key, String(i)])]);
}

/** 参加者の宣言は、参加者の並びと名前で見るので除く。 */
function factsOf(
  graph: FlowGraph,
  statements: readonly SequenceStatement[] = graph.sequence?.statements ?? [],
  /** 足した囲みに入る参加者 */
  added: readonly string[] = [],
): Facts {
  const labels = new Map(graph.edges.map((e) => [e.id, e.label]));
  const places = placesOf(statements);
  const members = new Map(graph.sequence?.boxes.map((b) => [b.key, b.members]));
  return {
    boxes: statements.filter(isBox).map((s) => members.get(s.key ?? '') ?? added),
    title: statements.find((s) => s.key === TITLE_KEY)?.frame?.title ?? '',
    people: graph.nodes.map(({ id, label }) => ({
      id,
      label,
      traits: graph.sequence?.traits[id] ?? '',
    })),
    statements: statements
      .filter((s) => s.kind !== 'participant' && !isTitle(s))
      .map(({ kind, key, parent, rest, refs, edgeId, frame, note }) => ({
        kind,
        key,
        parent: places.get(parent) ?? parent,
        rest,
        edgeId,
        ids: refs.map((r) => r.id),
        label: frame?.title ?? note?.label ?? labels.get(edgeId ?? '') ?? '',
        noteId: note?.id ?? null,
      })),
  };
}

/** 操作をしたら、そうなるはずの図。 */
function expectedAfter(before: FlowGraph, op: GraphOperation): Facts | null {
  const statements = before.sequence?.statements ?? [];
  const facts = factsOf(before);
  /** 文の番号を、`facts` での番号に直す */
  const factAt = (index: number) => factsOf(before, statements.slice(0, index)).statements.length;
  switch (op.kind) {
    case 'renameLabel':
      for (const p of facts.people) if (p.id === op.nodeId) p.label = normalizeLabel(op.label);
      break;
    case 'relabelEdge':
      for (const s of facts.statements) {
        if (s.edgeId === op.edgeId) s.label = normalizeLabel(op.label);
      }
      break;
    case 'addTitle':
      facts.title = normalizeLabel(op.title);
      break;
    case 'relabelFrame':
      if (op.frameId === TITLE_KEY) facts.title = normalizeLabel(op.label);
      for (const s of facts.statements) {
        if (s.key === op.frameId) s.label = normalizeLabel(op.label);
      }
      break;
    case 'relabelNote':
      for (const s of facts.statements) {
        if (s.noteId === op.noteId) s.label = normalizeLabel(op.label);
      }
      break;
    case 'addNote': {
      const at = facts.statements.findIndex((s) => op.after !== undefined && s.edgeId === op.after);
      const note: Fact = {
        ...{ kind: 'note', key: null, edgeId: null, noteId: null, rest: 'over ' },
        parent: facts.statements[at]?.parent ?? '',
        ids: op.targets,
        label: normalizeLabel(op.label),
      };
      facts.statements.splice(at < 0 ? facts.statements.length : at + 1, 0, note);
      break;
    }
    case 'wrapMessages':
    case 'splitFrame':
    case 'removeFrame': {
      if (op.kind === 'removeFrame' && op.frameId === TITLE_KEY) {
        facts.title = '';
        break;
      }
      const planned = planFrameEdit('', statements, op);
      return 'en' in planned ? null : factsOf(before, planned.statements);
    }
    case 'boxParticipants': {
      const planned = planBox(
        '',
        statements,
        before.nodes.map((n) => n.id),
        op,
      );
      return 'en' in planned ? null : factsOf(before, planned.statements, op.nodeIds);
    }
    case 'setMessageArrow':
      for (const s of facts.statements) {
        if (s.edgeId === op.edgeId) s.rest = withArrow(s.rest, op.arrow);
      }
      break;
    case 'setActivation': {
      const now = before.edges.find((e) => e.id === op.edgeId)?.activation;
      for (const s of facts.statements) {
        if (s.edgeId === op.edgeId && now !== (op.activation ?? undefined)) {
          s.rest = withActivation(s.rest, now !== undefined, op.activation);
        }
      }
      const closing = op.activation === null && endOfStarted(statements, op.edgeId);
      if (!closing) break;
      const at = factAt(statements.indexOf(closing));
      const fact = facts.statements[at];
      if (closing.edgeId === null) facts.statements.splice(at, 1);
      else if (fact) fact.rest = withActivation(fact.rest, true, null);
      break;
    }
    case 'addNode': {
      const kind = op.shape === 'actor' ? TRAITS.actor : TRAITS.rectangle;
      const traits = JSON.stringify([kind, null, null, null]);
      facts.people.push({ id: op.nodeId, label: normalizeLabel(op.label), traits });
      break;
    }
    case 'connect': {
      const ids = [op.from, op.to];
      const at = op.place && resolvePlace(statements, op.place);
      const end = pulledEnd(statements, at ?? null, op);
      if (end && 'en' in end) return null;
      const message = {
        kind: 'message',
        key: null,
        parent: placesOf(statements).get(at?.parent ?? '') ?? '',
        rest: end ? '->>+' : '->>',
        edgeId: null,
        noteId: null,
      } as const;
      const last = facts.statements.length;
      const index = at ? factAt(at.index) : last;
      const label = normalizeLabel(op.label ?? '');
      // 後ろから足すので、番号はずれない
      if (end) {
        const closing = {
          ...message,
          kind: 'activation',
          rest: `deactivate ${op.from}`,
          ids: [op.from],
          label: '',
        };
        facts.statements.splice(end.slot ? factAt(end.slot.index) : last, 0, closing as Fact);
      }
      facts.statements.splice(index, 0, { ...message, ids, label });
      break;
    }
    case 'remove': {
      const isLeft = (id: string) => !op.nodeIds.includes(id);
      const kept = statements.filter((s) => !isRemoved(s, op));
      facts.people = facts.people.filter((p) => isLeft(p.id));
      facts.statements = factsOf(before, kept).statements;
      facts.boxes = facts.boxes.map((ids) => ids.filter(isLeft));
      for (const s of facts.statements) s.ids = s.ids.filter(isLeft);
      break;
    }
    case 'moveMessage': {
      const moved = reorderMessage(statements, op);
      return 'en' in moved ? facts : factsOf(before, moved.statements);
    }
    case 'moveParticipant': {
      const ids = facts.people.map((p) => p.id);
      const next = reorderParticipant(ids, op.nodeId, op.to);
      facts.people.sort((a, b) => next.indexOf(a.id) - next.indexOf(b.id));
      if (op.boxKey === undefined) break;
      const keys = statements.filter(isBox).map((s) => s.key);
      facts.boxes = facts.boxes.map((members, i) => [
        ...members.filter((id) => id !== op.nodeId),
        ...(keys[i] === op.boxKey ? [op.nodeId] : []),
      ]);
      break;
    }
  }
  return facts;
}

const comparable = ({ people, statements, boxes, title }: Facts) =>
  JSON.stringify([
    people,
    title,
    boxes.map((ids) => ids.toSorted()),
    statements.map(({ kind, parent, rest, ids, label }) => [kind, parent, rest, ids, label]),
  ]);

/** 途中で現れるかいなくなる参加者と、そのメッセージ。 */
const lifetimesOf = ({ sequence, edges }: FlowGraph, gone: readonly string[]) =>
  JSON.stringify(
    sequence?.lifetimes
      .filter(({ id }) => !gone.includes(id))
      .map(({ id, messages }) => [id, ...messages.map((i) => [edges[i]?.from, edges[i]?.to])]),
  );

/** 種類を変えたメッセージだけが、選んだ種類になり、活性も番号も変わらないか。 */
function hasOnlyNewArrow(before: FlowGraph, after: FlowGraph, op: GraphOperation): boolean {
  if (op.kind !== 'setMessageArrow') return true;
  const looks = ({ edges }: FlowGraph) =>
    JSON.stringify(edges.map((e) => [e.kind, !!e.isOtherArrow, e.activation, e.number]));
  const edges = before.edges.map((e) =>
    e.id === op.edgeId ? { ...e, kind: op.arrow, isOtherArrow: undefined } : e,
  );
  return looks({ ...before, edges: edges as FlowGraph['edges'] }) === looks(after);
}

// @trace SPEC-SEQ-006
/** 書き換えた本文の図が、操作で決まるとおりになったか。枠・メモ・活性が変わっていないことも見る。 */
export function isExpectedSequenceEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  const gone = op.kind === 'remove' ? op.nodeIds : [];
  const expected = expectedAfter(before, op);
  const turnsOf = ({ sequence }: FlowGraph, id: string) =>
    openTurns(sequence?.statements ?? [], id);
  return (
    expected !== null &&
    hasOnlyNewArrow(before, after, op) &&
    comparable(expected) === comparable(factsOf(after)) &&
    (op.kind === 'setActivation' ||
      after.nodes.every(({ id }) => turnsOf(before, id) === turnsOf(after, id))) &&
    lifetimesOf(before, gone) === lifetimesOf(after, [])
  );
}

/** 動かしたメッセージの、書き換えた後の ID。同じ相手へのメッセージの ID は、順番で決まる。 */
export function movedMessageId(
  before: FlowGraph,
  after: FlowGraph,
  op: MoveMessage,
): string | null {
  const moved = reorderMessage(before.sequence?.statements ?? [], op);
  if ('en' in moved) return null;
  const index = moved.statements
    .filter((s) => s.kind === 'message')
    .findIndex((s) => s.edgeId === op.edgeId);
  return after.edges[index]?.id ?? null;
}
