import type { FlowGraph } from './graph.ts';
import type { EditPlan } from './plan-edit.ts';
import { findSpot, splitChain } from './split-chain.ts';
import { type Text, text } from './text.ts';

/** 図から選べる矢印の種類。`line` は、先のない実線 */
export type ArrowKind = 'arrow' | 'dotted' | 'thick' | 'line';
export type ArrowKindChange = {
  readonly kind: 'setArrowKind';
  readonly edgeId: string;
  readonly arrow: ArrowKind;
};

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const IN_CODE = text(
  'Change an arrow written this way in the code',
  'この書き方の矢印は、コードで変えてください',
);

/** `-->` や `<-.->`。前に `e1@` が付くことがある */
const WHOLE = /^([^\s|"]+@)?[xo<]?(?:-{2,}[-xo>]|={2,}[=xo>]|-\.+-[xo>]?|~{3,})$/;
/** `-- 文字 -->` の、始まり・文字・終わり */
const AROUND =
  /^([^\s|"]+@)?[xo<]?(?:--|==|-\.)(\s*)([\s\S]*?)(\s*)(?:-{2,}[-xo>]|={2,}[=xo>]|\.+-[xo>]?)$/;

/** 文字を挟むときの始まりと、`length` 段の長さの終わり。どちらもつなげると、文字のない矢印になる */
function marks(kind: ArrowKind, length: number): { open: string; close: string; whole: string } {
  const bar = (mark: string, end: string) => mark.repeat(length + 1) + end;
  if (kind === 'dotted') {
    const close = `${'.'.repeat(length)}->`;
    return { open: '-.', close, whole: `-${close}` };
  }
  const mark = kind === 'thick' ? '=' : '-';
  const close = bar(mark, kind === 'line' ? '-' : '>');
  return { open: mark + mark, close, whole: close };
}

/** 文字の書き方と長さを保って、種類だけを変えた矢印。読めない書き方なら `null` */
function writeArrow(written: string, kind: ArrowKind, length: number): string | null {
  const { open, close, whole } = marks(kind, length);
  // `-->|文字|` は、縦線の前までが矢印
  const pipe = written.indexOf('|');
  const head = pipe < 0 ? written : written.slice(0, pipe).trimEnd();
  const simple = WHOLE.exec(head);
  if (simple) return (simple[1] ?? '') + whole + written.slice(head.length);
  const around = AROUND.exec(written);
  if (!around) return null;
  const [, name = '', before = '', label = '', after = ''] = around;
  // 点線の中の点と、太線の中の等号は、矢印の続きと読まれる
  const isMistaken =
    !label.startsWith('"') &&
    label.includes(kind === 'dotted' ? '.' : kind === 'thick' ? '=' : '--');
  return name + open + before + (isMistaken ? `"${label}"` : label) + after + close;
}

// @trace SPEC-EDIT-018 SPEC-EDIT-019
/** 矢印の種類を変える。`&` でまとめて書いてあれば、順番を変えずに文を分ける。 */
export function planArrowKind(
  source: string,
  graph: FlowGraph,
  { edgeId, arrow: kind }: ArrowKindChange,
): EditPlan {
  const edge = graph.edges.find((e) => e.id === edgeId);
  if (!edge) return refuse(text('The arrow is not in the code', '矢印が本文にありません'));
  if (edge.kind === kind) return { ok: true, edits: [] };
  const spot = findSpot(graph, edgeId);
  const { start, end } = edge.arrowRange;
  const arrow = writeArrow(source.slice(start, end), kind, edge.length ?? 1);
  if (!spot || arrow === null) return refuse(IN_CODE);
  if (spot.chain.links[spot.link]?.edgeIds.length === 1)
    return { ok: true, edits: [{ range: edge.arrowRange, insert: arrow }] };
  const parts = splitChain(source, graph, spot, { arrow });
  return 'en' in parts ? refuse(parts) : { ok: true, edits: [parts.edit] };
}
