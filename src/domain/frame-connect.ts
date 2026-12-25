import type { FlowGraph, Frame } from './graph.ts';
import { encodeLabel } from './label.ts';
import { newNodeId } from './plan-edit.ts';
import { type Text, text } from './text.ts';
import type { TextEdit } from './text-edit.ts';

/** ID を書いていないサブグラフに、Mermaid が順番で付ける ID。 */
export const AUTO_FRAME_ID = /^subGraph\d+$/;

/** ノードか枠 `id` が、枠 `frameId` の中にあるか。何段下でもよい */
export function isWithin(graph: FlowGraph, id: string, frameId: string): boolean {
  const own = graph.frames.find((f) => f.id === id);
  const parent = own ? own.parent : graph.frames.find((f) => f.nodeIds.includes(id))?.id;
  return typeof parent === 'string' && (parent === frameId || isWithin(graph, parent, frameId));
}

/** 矢印の端に書く枠の ID。ID がなければ、見出しに書き足す分も返す。 */
function nameOf(
  source: string,
  { id, title, place }: Frame,
  used: readonly string[],
): { readonly id: string; readonly edits: readonly TextEdit[] } | Text {
  if (!place)
    return text(
      `It is not clear which frame "${title}" means, for example because its ID is written in two or more places. Give the frames different IDs in the code`,
      `枠「${title}」は、同じ ID で 2 か所以上に書かれているなど、どれを指すか決められません。コードで ID を分けてください`,
    );
  if (!AUTO_FRAME_ID.test(id)) return { id, edits: [] };
  if (place.title.kind === 'locked') return place.title.reason;
  if (title === '')
    return text('Give this frame a title first', '先に、この枠に題を付けてください');
  const { range } = place.title;
  const newId = newNodeId([source, ...used].join(' '));
  const written = encodeLabel(title, source[range.start] === '"');
  return { id: newId, edits: [{ range, insert: `${newId}[${written}]` }] };
}

// @trace SPEC-GROUP-006 SPEC-GROUP-008
/** 矢印の両端に書く ID と、そのために要る見出しの書き換え。 */
export function nameEnds(
  source: string,
  graph: FlowGraph,
  from: string,
  to: string,
): { readonly ids: readonly string[]; readonly edits: readonly TextEdit[] } | Text {
  if (isWithin(graph, from, to) || isWithin(graph, to, from))
    return text(
      'A frame cannot be connected to something inside it',
      '枠と、その中にあるものはつなげません',
    );
  if (graph.swimlane && graph.frames.some((f) => f.id === from || f.id === to))
    return text(
      'Only nodes can be connected in a swimlane diagram',
      'スイムレーン図でつなげるのは、ノードだけです。レーンや枠はつなげません',
    );
  const ids: string[] = [];
  const edits: TextEdit[] = [];
  for (const id of [from, to]) {
    const frame = graph.frames.find((f) => f.id === id);
    const named = frame ? nameOf(source, frame, ids) : { id, edits: [] };
    if ('en' in named) return named;
    ids.push(named.id);
    edits.push(...named.edits);
  }
  return { ids, edits };
}
