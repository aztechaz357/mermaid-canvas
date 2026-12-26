import type { FlowGraph } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import type { Target } from './code-ranges.ts';

/** ノードとして描くものの、図種ごとの呼び名 */
function nodeWord(graph: FlowGraph): Text {
  if (graph.sequence) return text('Participant', '参加者');
  if (graph.classes) return text('Class', 'クラス');
  if (graph.state) return text('State', '状態');
  if (graph.er) return text('Entity', 'エンティティ');
  if (graph.mindmap) return text('Branch', '枝');
  if (graph.gantt) return text('Task', 'タスク');
  if (graph.journey) return text('Task', '作業');
  if (graph.block) return text('Block', '箱');
  if (graph.timeline || graph.c4 || graph.usecase || graph.requirement)
    return text('Element', '要素');
  return text('Node', 'ノード');
}

function edgeWord(graph: FlowGraph): Text {
  if (graph.sequence) return text('Message', 'メッセージ');
  if (graph.classes || graph.er || graph.requirement || graph.usecase || graph.c4)
    return text('Line', '線');
  return text('Arrow', '矢印');
}

const named = (word: Text, name: string): Text => {
  const line = name.replace(/\s*\n\s*/g, ' ').trim();
  return line ? { en: `${word.en} “${line}”`, ja: `${word.ja}「${line}」` } : word;
};

// @trace SPEC-VIEW-032
/** 選んだものの呼び名。`caption` は、シーケンス図の枠に出ている題。 */
export function selectionName(
  graph: FlowGraph,
  selection: readonly Target[],
  caption?: string,
): Text {
  const [first] = selection;
  if (!first || selection.length > 1) {
    const count = selection.length;
    return text(`${count} selected`, `${count} 個を選択中`);
  }
  const nameOf = (id: string) =>
    graph.nodes.find((n) => n.id === id)?.label || graph.frames.find((f) => f.id === id)?.title;
  if (first.kind === 'edge') {
    const edge = graph.edges.find((e) => e.id === first.id);
    if (!edge) return edgeWord(graph);
    const ends = `${nameOf(edge.from) || edge.from} → ${nameOf(edge.to) || edge.to}`;
    return named(edgeWord(graph), edge.label || ends);
  }
  if (first.kind === 'frame') return named(text('Frame', '枠'), caption ?? nameOf(first.id) ?? '');
  if (first.kind === 'note') {
    const note = graph.notes?.find((n) => n.id === first.id);
    return named(text('Note', 'メモ'), note?.label ?? '');
  }
  if (first.kind === 'member') {
    const written = graph.nodes
      .flatMap((n) => [
        ...(n.classBox ? [...n.classBox.attributes, ...n.classBox.methods] : []),
        ...(n.attributeRows ?? []),
      ])
      .find((m) => m.id === first.id)?.written;
    return named(text('Row', '行'), written ?? '');
  }
  const node = graph.nodes.find((n) => n.id === first.id);
  if (node?.shape === 'start') return text('Start', '開始');
  if (node?.shape === 'end') return text('End', '終了');
  return named(nodeWord(graph), node?.label ?? '');
}
