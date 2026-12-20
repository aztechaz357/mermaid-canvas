import type { FlowGraph, SequenceStatement } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';
import {
  isRemoved,
  type MoveMessage,
  NEW_MESSAGE,
  reorderMessage,
  reorderParticipant,
} from '../domain/sequence-edit.ts';

/** 比べるための、文の中身。`edgeId` は操作の前だけで使う */
type Fact = Pick<SequenceStatement, 'kind' | 'parent' | 'rest' | 'edgeId'> & {
  ids: readonly string[];
  label: string;
};
type Person = { readonly id: string; label: string; readonly traits: string };
/** どちらも、並んでいる順番も比べる */
type Facts = { people: Person[]; statements: Fact[] };

const TRAITS = { rectangle: 'participant', actor: 'actor' } as const;

/** 参加者の宣言は、参加者の並びと名前で見るので除く。 */
function factsOf(
  graph: FlowGraph,
  statements: readonly SequenceStatement[] = graph.sequence?.statements ?? [],
): Facts {
  const labels = new Map(graph.edges.map((e) => [e.id, e.label]));
  return {
    people: graph.nodes.map(({ id, label }) => ({
      id,
      label,
      traits: graph.sequence?.traits[id] ?? '',
    })),
    statements: statements
      .filter((s) => s.kind !== 'participant')
      .map(({ kind, parent, rest, refs, edgeId }) => ({
        kind,
        parent,
        rest,
        edgeId,
        ids: refs.map((r) => r.id),
        label: labels.get(edgeId ?? '') ?? '',
      })),
  };
}

/** 操作をしたら、そうなるはずの図。 */
function expectedAfter(before: FlowGraph, op: GraphOperation): Facts {
  const statements = before.sequence?.statements ?? [];
  const facts = factsOf(before);
  switch (op.kind) {
    case 'renameLabel':
      for (const p of facts.people) if (p.id === op.nodeId) p.label = normalizeLabel(op.label);
      break;
    case 'relabelEdge':
      for (const s of facts.statements) {
        if (s.edgeId === op.edgeId) s.label = normalizeLabel(op.label);
      }
      break;
    case 'addNode': {
      const kind = op.shape === 'actor' ? TRAITS.actor : TRAITS.rectangle;
      const traits = JSON.stringify([kind, null, null, null, null]);
      facts.people.push({ id: op.nodeId, label: normalizeLabel(op.label), traits });
      break;
    }
    case 'connect': {
      const ids = [op.from, op.to];
      const message = { kind: 'message', parent: '', rest: '->>', edgeId: null } as const;
      facts.statements.push({ ...message, ids, label: NEW_MESSAGE });
      break;
    }
    case 'remove': {
      const isLeft = (id: string) => !op.nodeIds.includes(id);
      const kept = statements.filter((s) => !isRemoved(s, op));
      facts.people = facts.people.filter((p) => isLeft(p.id));
      facts.statements = factsOf(before, kept).statements;
      for (const s of facts.statements) s.ids = s.ids.filter(isLeft);
      break;
    }
    case 'moveMessage': {
      const moved = reorderMessage(statements, op);
      return typeof moved === 'string' ? facts : factsOf(before, moved.statements);
    }
    case 'moveParticipant': {
      const ids = facts.people.map((p) => p.id);
      const next = reorderParticipant(ids, op.nodeId, op.to);
      facts.people.sort((a, b) => next.indexOf(a.id) - next.indexOf(b.id));
      break;
    }
  }
  return facts;
}

const comparable = ({ people, statements }: Facts) =>
  JSON.stringify([people, statements.map((s) => ({ ...s, edgeId: null }))]);

/** 参加者の、活性の始まりと終わりの差。 */
function openTurns({ sequence }: FlowGraph, id: string): number {
  return (sequence?.statements ?? [])
    .flatMap((s) => s.turns)
    .reduce((sum, t) => (t.id === id ? sum + t.by : sum), 0);
}

/** 途中で現れるかいなくなる参加者と、そのメッセージ。 */
const lifetimesOf = ({ sequence, edges }: FlowGraph, gone: readonly string[]) =>
  JSON.stringify(
    sequence?.lifetimes
      .filter(({ id }) => !gone.includes(id))
      .map(({ id, messages }) => [id, ...messages.map((i) => [edges[i]?.from, edges[i]?.to])]),
  );

// @trace SPEC-SEQ-006
/** 書き換えた本文の図が、操作で決まるとおりになったか。枠・メモ・活性が変わっていないことも見る。 */
export function isExpectedSequenceEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  const gone = op.kind === 'remove' ? op.nodeIds : [];
  return (
    comparable(expectedAfter(before, op)) === comparable(factsOf(after)) &&
    after.nodes.every(({ id }) => openTurns(before, id) === openTurns(after, id)) &&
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
  if (typeof moved === 'string') return null;
  const index = moved.statements
    .filter((s) => s.kind === 'message')
    .findIndex((s) => s.edgeId === op.edgeId);
  return after.edges[index]?.id ?? null;
}
