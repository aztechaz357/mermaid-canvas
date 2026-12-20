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
  block: text(
    'Frames such as loop and alt are not shown. The messages inside are shown in order',
    'loop や alt などの枠は出ません。中のメッセージは、順に出ます',
  ),
  activation: text(
    'Activation bars (activate, + and -) are not shown',
    '活性（activate や + -）の帯は出ません',
  ),
  note: text('Notes are not shown', 'メモは出ません'),
  arrow: text(
    'Arrows other than ->>, -->>, -> and --> are shown as a similar arrow',
    '->>、-->>、->、--> 以外の矢印は、近い形の矢印で出ます',
  ),
  box: text('Boxes around participants (box) are not shown', '参加者の囲み（box）は出ません'),
  lifetime: text(
    'Participants that appear or leave partway (create, destroy) are shown from top to bottom',
    '途中で現れる参加者（create）も、はじめから終わりまで出ます',
  ),
  number: text(
    'Message numbers (autonumber) are not shown',
    'メッセージの番号（autonumber）は出ません',
  ),
  title: text('The title is not shown', '題（title）は出ません'),
};

// @trace SPEC-VIEW-013 SPEC-STATE-007 SPEC-SEQ-007
/** まだ正確に表示できない要素の説明。 */
export function unsupportedNotes(graph: FlowGraph): Text[] {
  const notes: Text[] = [];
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
  if (graph.subgraphIds.length > 0) {
    notes.push(
      graph.state
        ? text(
            'Frames of nested states, and arrows connected to them, are not shown',
            '入れ子の状態の枠と、枠につないだ矢印は出ません',
          )
        : text(
            'Subgraph frames, and arrows connected to them, are not shown',
            'サブグラフの枠と、枠につないだ矢印は出ません',
          ),
    );
  }
  if (graph.state?.hasNotes) notes.push(text('Notes are not shown', 'メモは出ません'));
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
      text('Links other than --> are shown as dashed arrows', '--> 以外の線は、点線で出ます'),
    );
  return notes;
}
