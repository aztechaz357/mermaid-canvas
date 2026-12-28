import type { Range } from '../domain/graph.ts';
import { applyEdits, type TextEdit } from '../domain/text-edit.ts';
import type { ImageFile } from './image-file.ts';
import { type Highlight, rangesFor, type SourceDocument } from './source-document.ts';
import type { ViewSettings } from './view-settings.ts';

/** 図の画面から、文書を持つ側へ送るもの。 */
export type ToHost =
  | { readonly type: 'ready' }
  /** `base` は書き換える前の本文。今の本文と違えば、位置がずれているので書き換えない */
  | { readonly type: 'edit'; readonly base: string; readonly edits: readonly TextEdit[] }
  | { readonly type: 'image'; readonly image: ImageFile }
  | { readonly type: 'highlight'; readonly highlight: Highlight }
  /** 図の画面で、見せ方を選び直した */
  | { readonly type: 'settings'; readonly settings: ViewSettings }
  /** 図の画面で、範囲を引いて選んだ */
  | { readonly type: 'rangeUsed' }
  | { readonly type: 'save' | 'undo' | 'redo' };

/** 文書を持つ側から、図の画面へ送るもの。 */
export type ToView =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'settings'; readonly settings: ViewSettings }
  /** 前に、範囲を引いて選んだことがある */
  | { readonly type: 'rangeUsed' }
  /** コードのカーソルが動いた。`base` はそのときの本文。図にしていない所なら `offset` は `null` */
  | { readonly type: 'cursor'; readonly base: string; readonly offset: number | null }
  /** `edit` への返事。1 つの `edit` に必ず 1 つ返す */
  | { readonly type: 'answer'; readonly accepted: boolean; readonly text: string };

/** 文書を持つ側で、文書そのものを扱う差し替え口。本文の改行は `\n` で受け渡す。 */
export interface HostDocument {
  getText(): string;
  /** 書き換えられなければ `false` */
  replace(edits: readonly TextEdit[]): Promise<boolean>;
  /** 今の強調と入れ替える。`reveals` なら、先頭の範囲が見えるようにする */
  highlight(ranges: readonly Range[], reveals: boolean): void;
  save(): Promise<void>;
  /** 保存先を利用者に選んでもらう。できなければ、そちらで理由を出す */
  saveImage(image: ImageFile): Promise<void>;
  undo(): Promise<void>;
  redo(): Promise<void>;
}

/** 見せ方の設定を扱う差し替え口。 */
export interface HostSettings {
  get(): ViewSettings;
  /** 残せなければ、そちらで理由を出す */
  set(settings: ViewSettings): Promise<void>;
}

/** 範囲を引いて選んだことがあるかを残す差し替え口。 */
export interface HostRangeUse {
  isUsed(): boolean;
  markUsed(): Promise<void>;
}

// @trace SPEC-VSC-005 SPEC-VSC-006 SPEC-VSC-007 SPEC-VSC-008 SPEC-VSC-025
export function hostEnd(
  document: HostDocument,
  post: (message: ToView) => void,
  settings?: HostSettings,
  rangeUse?: HostRangeUse,
) {
  const sendSettings = () => {
    if (settings) post({ type: 'settings', settings: settings.get() });
  };
  const sendText = () => post({ type: 'text', text: document.getText() });
  const edit = async (base: string, edits: readonly TextEdit[]) => {
    let accepted = false;
    try {
      accepted = document.getText() === base && (await document.replace(edits));
    } finally {
      post({ type: 'answer', accepted, text: document.getText() });
    }
  };
  const handle = async (message: ToHost) => {
    if (message.type === 'ready') {
      // 開き直した図の画面では、何も選んでいない
      document.highlight([], false);
      // 図を描く前に届くように、本文より先に送る
      sendSettings();
      if (rangeUse?.isUsed()) post({ type: 'rangeUsed' });
      sendText();
    } else if (message.type === 'highlight') {
      const ranges = rangesFor(document.getText(), message.highlight);
      if (ranges) document.highlight(ranges, message.highlight.isNew);
    } else if (message.type === 'image') {
      // 保存先を選ぶ画面は開いたままになりうるので、ほかの操作を待たせない
      document.saveImage(message.image).catch((error: unknown) => console.error(error));
    } else if (message.type === 'settings') {
      // 残せなかったら、図の画面を今の設定に戻す
      await settings?.set(message.settings);
      sendSettings();
    } else if (message.type === 'rangeUsed') await rangeUse?.markUsed();
    else if (message.type === 'edit') await edit(message.base, message.edits);
    else await document[message.type]();
  };
  // 書き換えは時間がかかるので、前のものが終わってから次を行う
  let last = Promise.resolve();
  return {
    receive(message: ToHost): void {
      last = last.then(() => handle(message)).catch((error: unknown) => console.error(error));
    },
    /** 文書が変わったら呼ぶ */
    changed: sendText,
    /** 設定が変わったら呼ぶ */
    settingsChanged: sendSettings,
    /** 利用者がコードのカーソルを動かしたら呼ぶ */
    cursor: (offset: number | null) => post({ type: 'cursor', base: document.getText(), offset }),
  };
}

type ViewEvents = {
  /** 文書の側で本文が変わった */
  readonly onText: (text: string) => void;
  /** 図からの書き換えが断られた。本文は、断られた後のものになっている */
  readonly onRefused: () => void;
  readonly onCursor: (base: string, offset: number | null) => void;
  readonly onSettings?: (settings: ViewSettings) => void;
  readonly onRangeUsed?: () => void;
};

// @trace SPEC-VSC-004 SPEC-VSC-008
export function viewEnd(
  post: (message: ToHost) => void,
  { onText, onRefused, onCursor, onSettings, onRangeUsed }: ViewEvents,
) {
  let text: string | null = null;
  let waiting = 0;
  let isRefused = false;
  const show = (next: string) => {
    if (next === text) return;
    text = next;
    onText(next);
  };
  const document: SourceDocument = {
    getSource: () => text ?? '',
    apply(edits) {
      const base = text ?? '';
      text = applyEdits(base, edits);
      waiting++;
      post({ type: 'edit', base, edits });
    },
    highlight: (highlight) => post({ type: 'highlight', highlight }),
  };
  return {
    ...document,
    start: () => post({ type: 'ready' }),
    save: () => post({ type: 'save' }),
    saveImage: (image: ImageFile) => post({ type: 'image', image }),
    saveSettings: (settings: ViewSettings) => post({ type: 'settings', settings }),
    markRangeUsed: () => post({ type: 'rangeUsed' }),
    undo: () => post({ type: 'undo' }),
    redo: () => post({ type: 'redo' }),
    receive(message: ToView): void {
      if (message.type === 'settings') {
        onSettings?.(message.settings);
        return;
      }
      if (message.type === 'rangeUsed') {
        onRangeUsed?.();
        return;
      }
      if (message.type === 'cursor') {
        onCursor(message.base, message.offset);
        return;
      }
      if (message.type === 'answer') {
        waiting--;
        isRefused ||= !message.accepted;
      }
      // 返事を待つ間に届く本文は、こちらの書き換えより古い。最後の返事に、最新の本文が付いてくる
      if (waiting > 0) return;
      show(message.text);
      if (isRefused) onRefused();
      isRefused = false;
    },
  };
}

// @trace SPEC-VSC-005
/** 本文の先頭からの文字数を、行と桁(どちらも 0 から)にする。 */
export function positionOf(text: string, offset: number) {
  const lines = text.slice(0, offset).split('\n');
  return { line: lines.length - 1, character: lines.at(-1)?.length ?? 0 };
}

// @trace SPEC-VSC-019
/**
 * コードのカーソルが動いたとき、利用者がコードで動かしたものか。
 * コードと図のどちらが使われているか（`inCode`）は遅れて伝わるので、ほかで決まらないときだけ見る。
 */
export function isMovedInCode(move: {
  /** マウスかキーで動いた */
  readonly byHand: boolean;
  readonly inCode: boolean;
  /** 図からの書き換えの途中 */
  readonly isWriting: boolean;
}): boolean {
  return !move.isWriting && (move.byHand || move.inCode);
}

// @trace SPEC-VSC-019
/** `positionOf` の逆。 */
export function offsetOf(
  text: string,
  { line, character }: { readonly line: number; readonly character: number },
): number {
  const before = text.split('\n').slice(0, line);
  return before.reduce((sum, l) => sum + l.length + 1, character);
}
