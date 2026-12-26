import type { FlowGraph } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

/** 比べるための枝。`shapes` のどれかの形なら、同じとみなす */
type Branch = {
  readonly id: string;
  label: string;
  shapes: readonly string[];
  trait: string;
  readonly children: Branch[];
};

/** 図を、根から順の木にする。 */
function treeOf({ nodes, mindmap }: FlowGraph): Branch[] {
  const branches = new Map(
    nodes.map((n): [string, Branch] => [
      n.id,
      {
        id: n.id,
        label: n.label,
        shapes: [n.shape],
        trait: mindmap?.traits[n.id] ?? '',
        children: [],
      },
    ]),
  );
  const roots: Branch[] = [];
  for (const n of nodes) {
    const self = branches.get(n.id) as Branch;
    const parent = mindmap?.places[n.id]?.parent ?? null;
    const above = parent === null ? undefined : branches.get(parent);
    (above ? above.children : roots).push(self);
  }
  return roots;
}

function find(branches: readonly Branch[], id: string): Branch | undefined {
  for (const b of branches) {
    if (b.id === id) return b;
    const inside = find(b.children, id);
    if (inside) return inside;
  }
  return undefined;
}

/** 枝を木から外す。外した枝を返す */
function detach(branches: Branch[], id: string): Branch | undefined {
  const at = branches.findIndex((b) => b.id === id);
  if (at >= 0) return branches.splice(at, 1)[0];
  for (const b of branches) {
    const found = detach(b.children, id);
    if (found) return found;
  }
  return undefined;
}

function parentOf(branches: Branch[], id: string): Branch[] | undefined {
  if (branches.some((b) => b.id === id)) return branches;
  for (const b of branches) {
    const found = parentOf(b.children, id);
    if (found) return found;
  }
  return undefined;
}

/** 足したばかりの枝。そのまま書けない文字なら四角になる */
const added = (label: string, trait: string): Branch => ({
  id: '',
  label: normalizeLabel(label),
  shapes: ['rounded', 'rectangle'],
  trait,
  children: [],
});

/** 操作をしたら、そうなるはずの木。 */
function expectedAfter(before: FlowGraph, op: GraphOperation): Branch[] {
  const roots = treeOf(before);
  const blank = JSON.stringify(['', [], false]);
  switch (op.kind) {
    case 'renameLabel': {
      const self = find(roots, op.nodeId);
      if (!self) break;
      self.label = normalizeLabel(op.label);
      // 形のない枝は、そのまま書けない文字にすると四角になる
      if (before.mindmap?.places[op.nodeId]?.text === null)
        self.shapes = [...self.shapes, 'rectangle'];
      break;
    }
    case 'addBranch': {
      const branch = added(op.label, blank);
      if (op.target === null) roots.push(branch);
      else if (op.place === 'child') find(roots, op.target)?.children.push(branch);
      else {
        const siblings = parentOf(roots, op.target);
        siblings?.splice(siblings.findIndex((b) => b.id === op.target) + 1, 0, branch);
      }
      break;
    }
    case 'moveBranch':
    case 'connect': {
      const [id, parent] = op.kind === 'connect' ? [op.to, op.from] : [op.nodeId, op.parent];
      if (before.mindmap?.places[id]?.parent === parent) break;
      const moved = detach(roots, id);
      if (moved) find(roots, parent)?.children.push(moved);
      break;
    }
    case 'swapBranches': {
      const [a, b] = op.nodeIds.map((id) => find(roots, id));
      if (!a || !b) break;
      const { label, shapes, trait } = a;
      Object.assign(a, { label: b.label, shapes: b.shapes, trait: b.trait });
      Object.assign(b, { label, shapes, trait });
      break;
    }
    case 'remove':
      for (const id of op.nodeIds) detach(roots, id);
      break;
    default:
      break;
  }
  return roots;
}

function isSame(expected: readonly Branch[], actual: readonly Branch[]): boolean {
  return (
    expected.length === actual.length &&
    expected.every((e, i) => {
      const a = actual[i] as Branch;
      return (
        e.label === a.label &&
        e.shapes.includes(a.shapes[0] ?? '') &&
        e.trait === a.trait &&
        isSame(e.children, a.children)
      );
    })
  );
}

// @trace SPEC-MIND-006
/** 書き換えた本文の図が、操作で決まるとおりになったか。枝の並び・形・アイコンも見る。 */
export function isExpectedMindmapEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  return !!after.mindmap && isSame(expectedAfter(before, op), treeOf(after));
}
