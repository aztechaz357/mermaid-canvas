import type { Activation, SequenceStatement } from './graph.ts';

/** 活性の帯。`start` と `end` は、始めた文と終えた文の番号。 */
export type ActivationSpan = {
  readonly id: string;
  /** 始めたときに、同じ参加者でもう始まっていた活性の数 */
  readonly depth: number;
  readonly start: number;
  /** 終わりがなければ `null` */
  end: number | null;
};

// @trace SPEC-SEQ-010
/** 文の順に、活性の始まりと終わりを組にする。終わりは、いちばん後に始まった活性を閉じる。 */
export function barsIn(statements: readonly SequenceStatement[]): ActivationSpan[] {
  const bars: ActivationSpan[] = [];
  statements.forEach(({ turns }, index) => {
    for (const { id, by } of turns) {
      const open = bars.filter((b) => b.id === id && b.end === null);
      if (by > 0) bars.push({ id, depth: open.length, start: index, end: null });
      const last = open.at(-1);
      if (by < 0 && last) last.end = index;
    }
  });
  return bars;
}

/** `index` 番目の文の前で続いている、参加者の活性の数。終わりのない活性は、図に出ないので数えない。 */
export const depthAt = (
  statements: readonly SequenceStatement[],
  id: string,
  index: number,
): number =>
  barsIn(statements).filter((b) => b.id === id && b.start < index && (b.end ?? -1) >= index).length;

/** メッセージで始まる活性を、終えている文。始めていないか、終わりがなければ `undefined`。 */
export function endOfStarted(
  statements: readonly SequenceStatement[],
  edgeId: string,
): SequenceStatement | undefined {
  const start = statements.findIndex((s) => s.edgeId === edgeId);
  return statements[barsIn(statements).find((b) => b.start === start)?.end ?? -1];
}

/** 始まる前に終わる活性がある参加者。なければ `undefined`。 */
export function endsTooSoon(statements: readonly SequenceStatement[]): string | undefined {
  const open = new Map<string, number>();
  for (const { id, by } of statements.flatMap((s) => s.turns)) {
    const count = (open.get(id) ?? 0) + by;
    if (count < 0) return id;
    open.set(id, count);
  }
  return undefined;
}

/** 参加者の、活性の始まりと終わりの差。 */
export const openTurns = (statements: readonly SequenceStatement[], id: string): number =>
  statements.flatMap((s) => s.turns).reduce((sum, t) => (t.id === id ? sum + t.by : sum), 0);

/** 矢印の記号に付いた `+` と `-` を付け替える。`has` は、今付いているか。 */
export function withActivation(sign: string, has: boolean, next: Activation | null): string {
  const arrow = has ? sign.replace(/\s*[+-]$/, '') : sign;
  return arrow + (next === null ? '' : next === 'start' ? '+' : '-');
}
