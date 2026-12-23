import type { Range } from '../domain/graph.ts';
import type { TextEdit } from '../domain/text-edit.ts';

/** 図で選んだものに対応する、本文の強調。 */
export type Highlight = {
  /** 範囲を求めたときの本文 */
  readonly base: string;
  /** 最後に選んだものが先頭。空なら、強調を消す */
  readonly ranges: readonly Range[];
  /** 選んだものが変わった。先頭の範囲が見えるようにする */
  readonly isNew: boolean;
};

// @trace SPEC-VIEW-023 SPEC-VSC-018
/** 今の本文に付ける範囲。`null` なら、今の強調をそのままにする。 */
export function rangesFor(current: string, { base, ranges, isNew }: Highlight) {
  // 消すだけなら、位置がずれていてもよい
  if (current === base || ranges.length === 0) return ranges;
  // 本文が変わった直後は、位置がずれている。図が作り直されると、もう一度届く
  return isNew ? [] : null;
}

/** 図から書き換える本文。どこで持っているかを、図の画面は知らない。 */
export interface SourceDocument {
  /** 今の本文。改行は `\n` */
  getSource(): string;
  /** 1 回で元に戻せる書き換え。直後の `getSource` に反映される */
  apply(edits: readonly TextEdit[]): void;
  /** 本文・カーソル・元に戻す履歴は変えない */
  highlight(highlight: Highlight): void;
}
