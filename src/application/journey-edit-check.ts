import type { JourneyDetails } from '../domain/graph.ts';
import { actorNames } from '../domain/journey-edit.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

/** 連番の ID は比較せず、同じ名前の場面や作業も出現順で区別する。 */
function contents({ rows }: JourneyDetails) {
  return rows.map((r) =>
    r.id === null
      ? { title: r.title }
      : { title: r.title, score: String(r.score), actors: r.actors },
  );
}

// @trace SPEC-JOURNEY-006
export function isExpectedJourneyEdit(
  before: JourneyDetails,
  after: JourneyDetails | undefined,
  op: GraphOperation,
): boolean {
  if (
    !after ||
    after.title !== before.title ||
    JSON.stringify(before.settings) !== JSON.stringify(after.settings)
  )
    return false;
  let expected = contents(before);
  const index = (id: string) => before.rows.findIndex((r) => r.id === id);
  switch (op.kind) {
    case 'addTask': {
      const at = op.after === null ? expected.length : index(op.after) + 1;
      expected.splice(at, 0, { title: normalizeLabel(op.label), score: '3', actors: [] });
      break;
    }
    case 'remove':
      expected = expected.filter((_, i) => !op.nodeIds.includes(before.rows[i]?.id ?? ''));
      break;
    case 'moveTask': {
      const at = index(op.nodeId);
      const to = at + op.by;
      const other = before.rows[to];
      if (other && (to !== 0 || other.id !== null)) {
        const [self] = expected.splice(at, 1);
        if (!self) return false;
        expected.splice(to, 0, self);
      }
      break;
    }
    case 'renameLabel':
    case 'setJourneyScore':
    case 'setJourneyActors': {
      const task = expected[index(op.nodeId)];
      if (!task || task.score === undefined) return false;
      if (op.kind === 'renameLabel') task.title = normalizeLabel(op.label);
      else if (op.kind === 'setJourneyScore') task.score = String(op.score);
      else task.actors = actorNames(op.actors);
      break;
    }
    default:
      return false;
  }
  return JSON.stringify(expected) === JSON.stringify(contents(after));
}
