import type { FlowGraph, SequenceFeature } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { hasErrors, type ParseOutcome, type Problem } from './diagram-parser.ts';

/** 画面に出す図の状態。 */
export type DiagramView = {
  readonly graph: FlowGraph;
  /** 本文に誤りがあり、`graph` が今の本文と合っていないかもしれない */
  readonly stale: boolean;
  readonly problems: readonly Problem[];
};

// @trace SPEC-VIEW-011
/** 誤りがある間は、直近の正しい図を残す。 */
export function nextView(previous: DiagramView | null, outcome: ParseOutcome): DiagramView {
  const stale = hasErrors(outcome);
  return {
    graph: stale && previous ? previous.graph : outcome.graph,
    stale,
    problems: outcome.problems,
  };
}

const HIDDEN: Readonly<Record<SequenceFeature, Text>> = {
  activation: text(
    'Activations with no end are not shown, as in Mermaid',
    '終わりのない活性は、Mermaid と同じく帯が出ません',
  ),
  arrow: text(
    'Two-way arrows, half arrows and circles on lifelines are shown as a similar arrow',
    '両方向の矢印、片側だけの矢印、縦の線の上の丸は、近い形の矢印で出ます',
  ),
  box: text(
    'Boxes with no participants, or only ones that appear earlier, are not shown, as in Mermaid',
    '参加者のいない囲み（box）と、先に現れた参加者だけの囲みは、Mermaid と同じく出ません',
  ),
  lifetime: text(
    'Participants that appear or leave partway (create, destroy) are shown from top to bottom',
    '途中で現れる参加者（create）も、はじめから終わりまで出ます',
  ),
};

// @trace SPEC-VIEW-013 SPEC-STATE-007 SPEC-SEQ-007 SPEC-CLASS-007 SPEC-ER-007 SPEC-MIND-007 SPEC-GANTT-007 SPEC-VIEW-027
/** まだ正確に表示できない要素の説明。 */
export function unsupportedNotes(graph: FlowGraph): Text[] {
  return [...(graph.unpainted ?? []), ...notesOfKind(graph)];
}

function notesOfKind(graph: FlowGraph): Text[] {
  // @trace SPEC-BLOCK-007
  if (graph.block) return [...graph.block.hidden];
  if (graph.usecase) return [...graph.usecase.hidden];
  if (graph.requirement) return [...graph.requirement.hidden];
  if (graph.c4) return [...graph.c4.hidden];
  if (graph.timeline) return [...graph.timeline.hidden];
  if (graph.journey) return [...graph.journey.hidden];
  const notes: Text[] = [...(graph.swimlane?.hidden ?? [])];
  if (graph.sequence) {
    notes.push(...graph.sequence.hidden.map((feature) => HIDDEN[feature]));
    if (graph.nodes.some((n) => n.shape === 'other')) {
      notes.push(
        text(
          'Participant types other than actor and database are shown as a dashed box',
          '人とデータベース以外の種類の参加者は、点線の四角で出ます',
        ),
      );
    }
    return notes;
  }
  if (graph.mindmap) {
    const { icons, classes, markdown } = graph.mindmap.hidden;
    if (icons > 0) notes.push(text('Icons are not shown', 'アイコンは出ません'));
    if (classes > 0)
      notes.push(text('Colors set with ::: are not shown', '::: で付けた色は出ません'));
    if (markdown > 0)
      notes.push(text('Markdown text is shown as plain text', 'Markdown の文字は、飾らずに出ます'));
    if (graph.nodes.some((n) => n.shape === 'other'))
      notes.push(
        text(
          'Cloud, bang and hexagon shapes are shown as a dashed box',
          '雲・爆発・六角形の形は、点線の四角で出ます',
        ),
      );
    return notes;
  }
  if (graph.gantt) {
    const { hidden } = graph.gantt;
    if (hidden.includes('compact'))
      notes.push(
        text(
          'The compact display is shown with one task per row',
          '詰めた表示（compact）は、1 行に 1 つのタスクで出ます',
        ),
      );
    if (hidden.includes('click'))
      notes.push(text('Links set with click are not shown', 'click で付けたリンクは出ません'));
    if (hidden.includes('todayStyle'))
      notes.push(
        text(
          'The style of the today line is not shown',
          '今日の線の見た目の指定（todayMarker）は出ません',
        ),
      );
    return notes;
  }
  if (graph.er) {
    if (graph.er.hiddenLines > 0)
      notes.push(
        text('Lines connected to a subgraph are not shown', 'subgraph につないだ線は、出ません'),
      );
    return notes;
  }
  if (graph.classes) {
    if (graph.nodes.some((n) => n.shape === 'other')) {
      notes.push(
        text(
          'Interfaces written with () are shown as a dashed box',
          '() で書いたインターフェースは、点線の四角で出ます',
        ),
      );
    }
    return notes;
  }
  if (graph.nodes.some((n) => n.shape === 'other')) {
    notes.push(
      text(
        'Shapes other than rectangle, rounded, diamond, circle and cylinder are shown as a dashed box',
        '四角・角丸・ひし形・丸・円柱以外の形は、点線の四角で出ます',
      ),
    );
  }
  if (graph.edges.some((e) => e.kind === 'other'))
    notes.push(
      text(
        'Lines such as --x, --o and <--> are shown as dashed arrows',
        '--x、--o、<--> などの線は、点線で出ます',
      ),
    );
  return notes;
}
