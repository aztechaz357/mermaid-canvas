import type { TextEdit } from '../domain/text-edit.ts';

/** 図から書き換える本文。どこで持っているかを、図の画面は知らない。 */
export interface SourceDocument {
  /** 今の本文。改行は `\n` */
  getSource(): string;
  /** 1 回で元に戻せる書き換え。直後の `getSource` に反映される */
  apply(edits: readonly TextEdit[]): void;
}
