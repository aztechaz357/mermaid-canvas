import type { Text } from '../domain/text.ts';

/** 保存先のファイル。 */
export interface FileRef {
  readonly name: string;
  /** 開いた後にほかで書き換えられていたら、書かずに `'changed'` を返す。`force` なら上書きする */
  save(content: string, force: boolean): Promise<'saved' | 'changed'>;
}

export type OpenedFile = { readonly ref: FileRef; readonly content: string };

/** ファイルの読み書きの差し替え口。利用者が選ぶのをやめたら `null` を返す。 */
export interface FileStore {
  /** `kind` は、選ぶ画面に出すファイルの種類の名前 */
  open(kind: string): Promise<OpenedFile | null>;
  saveAs(suggestedName: string, content: string, kind: string): Promise<FileRef | null>;
}

/** 利用者に見せてよい理由のある失敗。 */
export class FileProblem extends Error {
  readonly reason: Text;
  constructor(reason: Text) {
    super(reason.en);
    this.reason = reason;
  }
}

/** 再読み込みしても残す、書きかけの本文。 */
export type Draft = {
  readonly name: string | null;
  /** 最後に開いたか保存したときの、ファイルの中身そのもの */
  readonly original: string;
  readonly text: string;
};

export interface DraftStore {
  load(): Draft | null;
  /** 残せなければ `false` */
  save(draft: Draft): boolean;
}
