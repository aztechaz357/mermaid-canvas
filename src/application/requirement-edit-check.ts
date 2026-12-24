import type { FlowGraph } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';
import { toRequirementName } from '../domain/requirement-edit.ts';

type Key = { readonly shape: string; name: string };

/** 名前が変わると ID も変わるので、要求か要素かと、名前の組で指す。 */
function contents({ direction, nodes, edges, requirement }: FlowGraph) {
  const keys = new Map(nodes.map((n): [string, Key] => [n.id, { shape: n.shape, name: n.label }]));
  const missing: Key = { shape: '', name: '' };
  return {
    direction,
    nodes: nodes.map((n) => ({
      key: keys.get(n.id) ?? missing,
      type: n.requirement?.kind,
      fields: { ...n.requirement?.fields } as Record<string, string>,
      trait: requirement?.traits[n.id],
    })),
    edges: edges.map((e) => ({
      from: keys.get(e.from) ?? missing,
      to: keys.get(e.to) ?? missing,
      word: e.requirement,
    })),
    /** 図に出ていない定義と関係、色の指定が指す名前 */
    others: (requirement?.statements ?? []).flatMap((s) => {
      if (s.kind === 'box') return s.nodeId === null ? [[s.type, s.name.label]] : [];
      if (s.kind === 'relation')
        return s.edgeId === null ? [[s.word, s.from.label, s.to.label]] : [];
      return [[s.word, ...s.targets.map((t) => t.label)]];
    }),
    settings: requirement?.settings,
    keys,
  };
}

function snapshot({ keys: _, nodes, ...rest }: ReturnType<typeof contents>): string {
  const fields = (f: Record<string, string>) =>
    Object.entries(f).sort(([a], [b]) => (a < b ? -1 : 1));
  // 要求を先に並べるほかは、書いた順のまま
  return JSON.stringify([nodes.map((n) => ({ ...n, fields: fields(n.fields) })), rest]);
}

// @trace SPEC-REQUIREMENT-006
/** 書き換えた本文の図が、操作で決まるとおりになったか。 */
export function isExpectedRequirementEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  if (!after.requirement) return false;
  const view = contents(before);
  const nodeAt = (id: string) => view.nodes[before.nodes.findIndex((n) => n.id === id)];
  const edgeAt = (id: string) => view.edges[before.edges.findIndex((e) => e.id === id)];
  switch (op.kind) {
    case 'addNode': {
      const name = toRequirementName(op.label);
      const added = after.nodes.find((n) => n.label === name);
      const node = {
        key: { shape: op.shape, name },
        type: op.shape === 'element' ? ('element' as const) : ('requirement' as const),
        fields: {},
        // 足したものは、まだ何も付いていない
        trait: added && after.requirement.traits[added.id],
      };
      const requirements = view.nodes.filter((n) => n.key.shape === 'requirement').length;
      view.nodes.splice(op.shape === 'element' ? view.nodes.length : requirements, 0, node);
      break;
    }
    case 'renameLabel': {
      const node = nodeAt(op.nodeId);
      if (!node) return false;
      const old = node.key.name;
      const { shape } = node.key;
      const isShadowed =
        shape === 'element' &&
        view.nodes.some((n) => n.key.shape === 'requirement' && n.key.name === old);
      const name = normalizeLabel(op.label) === old ? old : toRequirementName(op.label);
      node.key.name = name;
      view.others = view.others.map(([word = '', ...names]) => {
        const isBox =
          names.length === 1 &&
          before.requirement?.statements.some(
            (s) =>
              s.kind === 'box' && s.nodeId === null && s.type === word && s.name.label === names[0],
          );
        const isOwn = isBox ? (word === 'element') === (shape === 'element') : !isShadowed;
        return [word, ...names.map((n) => (isOwn && n === old ? name : n))];
      });
      break;
    }
    case 'setRequirementKind': {
      const node = nodeAt(op.nodeId);
      if (!node) return false;
      node.type = op.type;
      break;
    }
    case 'setRequirementField': {
      const node = nodeAt(op.nodeId);
      if (!node) return false;
      const value = normalizeLabel(op.value);
      if (value === '') delete node.fields[op.field];
      else node.fields[op.field] = value;
      break;
    }
    case 'connect': {
      const [from, to] = [view.keys.get(op.from), view.keys.get(op.to)];
      if (!from || !to) return false;
      const isSatisfied = from.shape === 'element' && to.shape === 'requirement';
      view.edges.push({ from, to, word: isSatisfied ? 'satisfies' : 'traces' });
      break;
    }
    case 'setRequirementRelation': {
      const edge = edgeAt(op.edgeId);
      if (!edge) return false;
      edge.word = op.relation;
      break;
    }
    case 'reverseRequirementRelation': {
      const edge = edgeAt(op.edgeId);
      if (!edge) return false;
      [edge.from, edge.to] = [edge.to, edge.from];
      break;
    }
    case 'remove': {
      const gone = new Set(op.nodeIds);
      view.nodes = view.nodes.filter((_, i) => !gone.has(before.nodes[i]?.id ?? ''));
      view.edges = view.edges.filter((_, i) => {
        const e = before.edges[i];
        return !!e && !gone.has(e.from) && !gone.has(e.to) && !op.edgeIds.includes(e.id);
      });
      break;
    }
    default:
      return false;
  }
  return snapshot(view) === snapshot(contents(after));
}
