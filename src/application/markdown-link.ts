import { type Text, text } from '../domain/text.ts';
import type { HostDocument } from './document-link.ts';
import {
  blockAt,
  blockText,
  innerOffset,
  type LineChange,
  outerEdits,
  outerRanges,
  trackLine,
} from './markdown-block.ts';

const GONE = text(
  'The mermaid block was not found, so nothing was changed',
  'mermaid のブロックが見つからないので、書き換えませんでした',
);

// @trace SPEC-VSC-015 SPEC-VSC-016 SPEC-VSC-017
/**
 * Markdown の文書の、1 つの mermaid のブロックを、図の画面から見た 1 つの文書にする。
 * `line` は、ブロックの中のどこかの行。保存や元に戻す操作は、Markdown の文書のものを使う。
 */
export function blockDocument(outer: HostDocument, line: number, warn: (reason: Text) => void) {
  const find = (at: number) => blockAt(outer.getText(), at);
  let open = find(line)?.openLine ?? line;
  const current = () => {
    const block = blockAt(outer.getText(), open);
    return block?.openLine === open ? block : null;
  };
  const read = () => {
    const block = current();
    return block ? blockText(outer.getText(), block) : null;
  };
  // ブロックが消えても、図は前のまま見せる
  let last = read() ?? '';
  const document: HostDocument = {
    getText() {
      last = read() ?? last;
      return last;
    },
    async replace(edits) {
      const block = current();
      if (!block) {
        warn(GONE);
        return false;
      }
      return outer.replace(outerEdits(outer.getText(), block, edits));
    },
    highlight(ranges, reveals) {
      const block = current();
      outer.highlight(block ? outerRanges(outer.getText(), block, ranges) : [], reveals);
    },
    save: () => outer.save(),
    saveImage: (image) => outer.saveImage(image),
    undo: () => outer.undo(),
    redo: () => outer.redo(),
  };
  return {
    document,
    /** Markdown の本文での位置を、図にしているブロックの中の位置にする。中でなければ `null` */
    innerOffset(offset: number): number | null {
      const block = current();
      return block && innerOffset(outer.getText(), block, offset);
    },
    /** 本文が変わったら、変化を後ろのものから順に渡す */
    changed(changes: readonly LineChange[]) {
      open = trackLine(open, changes);
    },
    /** 別のブロックに切り替える */
    show(next: number) {
      open = find(next)?.openLine ?? next;
      last = read() ?? last;
    },
  };
}
