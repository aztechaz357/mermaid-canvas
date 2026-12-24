import type { FlowGraph, Note } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import { idWithout } from '../domain/namespace-edit.ts';
import type { AddNote } from '../domain/note-edit.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

type Fact = Pick<Note, 'label' | 'targets' | 'side' | 'parent'>;

/** 状態遷移図で、ノードか枠が直接入っている枠。 */
const parentOf = ({ frames }: FlowGraph, id: string | undefined): string | null =>
  frames.find((f) => f.id === id)?.parent ??
  frames.find((f) => id !== undefined && f.nodeIds.includes(id))?.id ??
  null;

/** 操作をしたら、そうなるはずのメモ。 */
function expectedAfter(graph: FlowGraph, op: GraphOperation): Fact[] {
  const notes: readonly Note[] = graph.notes ?? [];
  switch (op.kind) {
    case 'addNote': {
      const [target] = op.targets;
      const added: Fact = {
        label: normalizeLabel(op.label),
        targets: op.targets,
        side: graph.state ? 'right' : 'left',
        parent: graph.state ? parentOf(graph, target) : null,
      };
      return [...notes, added];
    }
    case 'relabelNote':
      return notes.map((n) => (n.id === op.noteId ? { ...n, label: normalizeLabel(op.label) } : n));
    case 'remove':
      return notes.filter(
        (n) => !op.noteIds?.includes(n.id) && !n.targets.some((t) => op.nodeIds.includes(t)),
      );
    case 'removeFrame':
      return graph.classes
        ? notes.map((n) => ({ ...n, parent: n.parent && idWithout(n.parent, op.frameId) }))
        : [...notes];
    default:
      return [...notes];
  }
}

const comparable = (facts: readonly Fact[], hasParents: boolean) =>
  JSON.stringify(
    facts
      .map((n) => JSON.stringify([n.label, n.targets, n.side, hasParents ? n.parent : null]))
      .sort(),
  );

// @trace SPEC-NOTE-005
/** 状態遷移図とクラス図のメモが、操作で決まるとおりになったか。`hasParents` なら、入っている枠も見る。 */
export function isExpectedNotes(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
  hasParents = true,
): boolean {
  return (
    comparable(expectedAfter(before, op), hasParents) === comparable(after.notes ?? [], hasParents)
  );
}

/** 足したメモの、書き換えた後の ID。ID は本文での順番で決まる。 */
export function addedNoteId(
  { notes = [], sequence }: FlowGraph,
  after: FlowGraph,
  op: AddNote,
): string | null {
  const statements = sequence?.statements ?? [];
  const at = op.after === undefined ? -1 : statements.findIndex((s) => s.edgeId === op.after);
  const index = at < 0 ? notes.length : statements.slice(0, at).filter((s) => s.note).length;
  return after.notes?.[index]?.id ?? null;
}
