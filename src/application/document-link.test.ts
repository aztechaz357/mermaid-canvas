import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyEdits, type TextEdit } from '../domain/text-edit.ts';
import {
  type HostDocument,
  hostEnd,
  isMovedInCode,
  offsetOf,
  positionOf,
  type ToHost,
  viewEnd,
} from './document-link.ts';
import type { ImageFile } from './image-file.ts';

const at = (start: number, end: number, insert: string): TextEdit => ({
  range: { start, end },
  insert,
});
const settle = () => new Promise((done) => setImmediate(done));

/** 届く順番を保ったまま、届く時を選べる 2 つの端。 */
function link(text: string) {
  const toHost: ToHost[] = [];
  const toView: (() => void)[] = [];
  const log = {
    done: [] as string[],
    saved: [] as string[],
    images: [] as ImageFile[],
    refused: 0,
    cursors: [] as [string, number | null][],
    shown: [] as string[],
    /** 強調した文字と、そこまで動かすか */
    lit: [] as [string[], boolean][],
    isReadOnly: false,
  };
  const doc = { text };
  const document: HostDocument = {
    getText: () => doc.text,
    replace: async (edits) => {
      if (log.isReadOnly) return false;
      await Promise.resolve();
      doc.text = applyEdits(doc.text, edits);
      host.changed();
      return true;
    },
    undo: async () => {
      log.done.push(`undo ${doc.text}`);
    },
    redo: async () => {
      log.done.push(`redo ${doc.text}`);
    },
    highlight: (ranges, reveals) => {
      log.lit.push([ranges.map((r) => doc.text.slice(r.start, r.end)), reveals]);
    },
    save: async () => {
      log.saved.push(doc.text);
    },
    // 保存先を選ぶ画面を、開いたままにする
    saveImage: (image) => {
      log.images.push(image);
      return new Promise<void>(() => {});
    },
  };
  const host = hostEnd(document, (message) => {
    toView.push(() => view.receive(message));
  });
  const view = viewEnd(
    (message) => {
      toHost.push(message);
    },
    {
      onText: (shown) => log.shown.push(shown),
      onRefused: () => log.refused++,
      onCursor: (base, offset) => log.cursors.push([base, offset]),
    },
  );
  const deliverToHost = async () => {
    const message = toHost.shift();
    if (message) host.receive(message);
    await settle();
  };
  const deliverToView = () => toView.shift()?.();
  return {
    doc,
    log,
    host,
    view,
    toHost,
    deliverToHost,
    deliverToView,
    type: (next: string) => {
      doc.text = next;
      host.changed();
    },
    deliverAll: async () => {
      while (toHost.length + toView.length > 0) {
        await deliverToHost();
        while (toView.length > 0) deliverToView();
      }
    },
    start: async () => {
      view.start();
      await deliverToHost();
      deliverToView();
    },
  };
}

// @verifies SPEC-VSC-008
describe('UT-LINK 図の画面と、外にある文書をつなぐ', () => {
  it('始めると本文が届き、文書が変わると届き直す', async () => {
    const l = link('abc');
    await l.start();
    l.type('abcd');
    await l.deliverAll();
    expect(l.log.shown).toEqual(['abc', 'abcd']);
  });

  it('図からの書き換えは、画面ではすぐに、文書には届いたときに反映される', async () => {
    const l = link('abc');
    await l.start();
    l.view.apply([at(1, 2, 'X')]);
    expect(l.view.getSource()).toBe('aXc');
    expect(l.doc.text).toBe('abc');
    await l.deliverAll();
    expect(l.doc.text).toBe('aXc');
  });

  it('返事を待たずに続けて書き換えても、すべて順に入る', async () => {
    const l = link('abc');
    await l.start();
    l.view.apply([at(3, 3, '1')]);
    l.view.apply([at(4, 4, '2')]);
    // 2 つ目が届く前に 1 つ目の結果が届いても、画面は前の本文に戻らない
    await l.deliverToHost();
    while (l.toHost.length < 1) await settle();
    l.deliverToView();
    expect(l.view.getSource()).toBe('abc12');
    await l.deliverAll();
    expect(l.doc.text).toBe('abc12');
    expect(l.log.refused).toBe(0);
  });

  // @verifies SPEC-VSC-018
  it('強調は、もとの本文が今の本文と同じときだけ、文書に付ける', async () => {
    const l = link('abc');
    await l.start();
    l.log.lit.length = 0;
    // 図から書き換えてすぐに強調しても、書き換えが入ってから付く
    l.view.apply([at(0, 0, 'X')]);
    l.view.highlight({ base: 'Xabc', ranges: [{ start: 1, end: 3 }], isNew: true });
    await l.deliverAll();
    expect(l.log.lit).toEqual([[['ab'], true]]);
    // コードを変えた直後は位置がずれているので、同じものの付け直しは待つ
    l.doc.text = 'YYXabc';
    l.view.highlight({ base: 'Xabc', ranges: [{ start: 1, end: 3 }], isNew: false });
    await l.deliverAll();
    expect(l.log.lit).toHaveLength(1);
    // 別のものを選んだのなら、前の強調は残さない
    l.view.highlight({ base: 'Xabc', ranges: [{ start: 0, end: 1 }], isNew: true });
    await l.deliverAll();
    expect(l.log.lit.at(-1)).toEqual([[], true]);
  });

  // @verifies SPEC-VSC-019
  it('カーソルの位置は、そのときの本文と一緒に届き、図の本文は変えない', async () => {
    const l = link('abc');
    await l.start();
    l.doc.text = 'abcd';
    l.host.cursor(4);
    l.host.cursor(null);
    await l.deliverAll();
    expect(l.log.cursors).toEqual([
      ['abcd', 4],
      ['abcd', null],
    ]);
    expect(l.view.getSource()).toBe('abc');
  });

  // @verifies SPEC-VSC-019
  it('行と桁は、本文の先頭からの文字数に戻せる', () => {
    const text = 'ab\n\nあいう\n';
    for (let offset = 0; offset <= text.length; offset++)
      expect(offsetOf(text, positionOf(text, offset))).toBe(offset);
  });

  // @verifies SPEC-VSC-018
  it('図の画面が開き直されたら、前の強調を消す', async () => {
    const l = link('abc');
    await l.start();
    expect(l.log.lit).toEqual([[[], false]]);
  });

  it('続けて届いた 2 つの書き換えを、1 つずつ順に行う', async () => {
    const l = link('abc');
    await l.start();
    l.view.apply([at(3, 3, '1')]);
    l.view.apply([at(4, 4, '2')]);
    const both = [l.deliverToHost(), l.deliverToHost()];
    await Promise.all(both);
    expect(l.doc.text).toBe('abc12');
  });

  it('先に本文が変わっていたら、古い位置で書き換えずに断る', async () => {
    const l = link('abc');
    await l.start();
    l.view.apply([at(0, 1, 'X')]);
    l.type('--abc');
    await l.deliverAll();
    expect(l.doc.text).toBe('--abc');
    expect(l.view.getSource()).toBe('--abc');
    expect(l.log.refused).toBe(1);
  });

  it('書き換えられない文書なら、断って元の本文に戻す', async () => {
    const l = link('abc');
    await l.start();
    l.log.isReadOnly = true;
    l.view.apply([at(0, 1, 'X')]);
    await l.deliverAll();
    expect(l.view.getSource()).toBe('abc');
    expect(l.log.refused).toBe(1);
  });

  it('書き換えた直後の保存は、書き換えの後に行う', async () => {
    const l = link('abc');
    await l.start();
    l.view.apply([at(0, 1, 'X')]);
    l.view.save();
    await l.deliverAll();
    expect(l.log.saved).toEqual(['Xbc']);
  });

  it('書き換えた直後に元に戻すと、書き換えの後に行う', async () => {
    const l = link('abc');
    await l.start();
    l.view.apply([at(0, 1, 'X')]);
    l.view.undo();
    l.view.redo();
    await l.deliverAll();
    expect(l.log.done).toEqual(['undo Xbc', 'redo Xbc']);
  });

  it('画像の保存先を選んでいる間も、書き換えは待たせない', async () => {
    const l = link('abc');
    await l.start();
    const image: ImageFile = { drawnBy: 'canvas', format: 'svg', data: new Uint8Array([1]) };
    l.view.saveImage(image);
    l.view.apply([at(0, 1, 'X')]);
    await l.deliverAll();
    expect(l.log.images).toEqual([image]);
    expect(l.doc.text).toBe('Xbc');
  });

  it('コードと図の編集がどう重なっても、最後は同じ本文になり、図の書き換えは狙った本文にだけ入る', async () => {
    const step = fc.oneof(
      fc.record({ kind: fc.constant('view' as const), at: fc.nat(20) }),
      fc.record({ kind: fc.constant('type' as const), at: fc.nat(20) }),
      fc.record({ kind: fc.constantFrom('toHost' as const, 'toView' as const), at: fc.nat(0) }),
    );
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 25 }), async (steps) => {
        const l = link('abc');
        await l.start();
        let count = 0;
        // 印の前後の文字を控えておき、入った場所が狙いどおりかを調べる
        const intended = new Map<string, string>();
        for (const { kind, at: where } of steps) {
          if (kind === 'toHost') await l.deliverToHost();
          else if (kind === 'toView') l.deliverToView();
          else {
            const mark = String.fromCodePoint(0x4e00 + count++);
            const text = kind === 'view' ? l.view.getSource() : l.doc.text;
            const i = Math.min(where, text.length);
            if (kind === 'type') l.type(text.slice(0, i) + mark + text.slice(i));
            else {
              intended.set(mark, text.slice(0, i) + mark + text.slice(i));
              const before = l.doc.text;
              l.view.apply([at(i, i, mark)]);
              expect(l.doc.text).toBe(before);
            }
          }
          for (const [mark, whole] of intended) {
            if (!l.doc.text.includes(mark)) continue;
            expect(l.doc.text).toBe(whole);
            intended.delete(mark);
          }
        }
        await l.deliverAll();
        expect(l.view.getSource()).toBe(l.doc.text);
      }),
      { numRuns: 200 },
    );
  });

  // @verifies SPEC-VSC-019
  it.each([
    ['マウスかキーで動かした', { byHand: true }, true],
    [
      '図が選ばれたままと伝わっていても、マウスかキーで動かした',
      { byHand: true, inCode: false },
      true,
    ],
    ['コードで元に戻すなどして動いた', {}, true],
    ['図を使っている間に動いた', { inCode: false }, false],
    ['図からの書き換えで動いた', { isWriting: true }, false],
    ['図からの書き換えの途中にキーで動いた', { byHand: true, isWriting: true }, false],
  ])('コードのカーソルを利用者が動かしたかを見分ける: %s', (_, given, expected) => {
    const move = { byHand: false, inCode: true, isWriting: false, ...given };
    expect(isMovedInCode(move)).toBe(expected);
  });

  it.each([
    [0, { line: 0, character: 0 }],
    [2, { line: 0, character: 2 }],
    [3, { line: 1, character: 0 }],
    [5, { line: 2, character: 1 }],
  ])('%i 文字目を、行と桁にする', (offset, expected) => {
    expect(positionOf('ab\n\nc', offset)).toEqual(expected);
  });
});

// @verifies SPEC-VSC-022
describe('UT-VIEWSETTINGS 見せ方の設定を図の画面へ送る', () => {
  const document: HostDocument = {
    getText: () => '本文',
    replace: async () => true,
    highlight: () => {},
    save: async () => {},
    saveImage: async () => {},
    undo: async () => {},
    redo: async () => {},
  };

  it('図を描く前に、本文より先に届き、変えるとまた届く', async () => {
    const log: string[] = [];
    let toCorners = true;
    const view = viewEnd(() => {}, {
      onText: (text) => log.push(text),
      onRefused: () => {},
      onCursor: () => {},
      onSettings: (settings) => log.push(`角 ${settings.toCorners}`),
    });
    const host = hostEnd(document, view.receive, {
      get: () => ({ toCorners, toFlow: false, hasJumps: false }),
      set: async () => {},
    });
    host.receive({ type: 'ready' });
    await settle();
    toCorners = false;
    host.settingsChanged();
    expect(log).toEqual(['角 true', '本文', '角 false']);
  });

  // @verifies SPEC-VSC-023
  it.each([
    ['残せると、選んだほうになる', true],
    ['残せないと、もとの設定に戻る', false],
  ])('図の画面で選び直し、%s', async (_, canSave) => {
    const log: boolean[] = [];
    let now = { toCorners: false, toFlow: false, hasJumps: false };
    const host = hostEnd(document, (message) => view.receive(message), {
      get: () => now,
      set: async (settings) => {
        if (canSave) now = settings;
      },
    });
    const view = viewEnd(host.receive, {
      onText: () => {},
      onRefused: () => {},
      onCursor: () => {},
      onSettings: ({ toCorners }) => log.push(toCorners),
    });
    view.saveSettings({ toCorners: true, toFlow: false, hasJumps: false });
    await settle();
    expect(log).toEqual([canSave]);
  });
});

// @verifies SPEC-VSC-025
describe('UT-RANGEUSE 範囲で選んだことを、文書を持つ側に残す', () => {
  const document: HostDocument = {
    getText: () => '本文',
    replace: async () => true,
    highlight: () => {},
    save: async () => {},
    saveImage: async () => {},
    undo: async () => {},
    redo: async () => {},
  };
  const open = (log: string[], rangeUse: { isUsed(): boolean; markUsed(): Promise<void> }) => {
    const host = hostEnd(document, (message) => view.receive(message), undefined, rangeUse);
    const view = viewEnd(host.receive, {
      onText: (text) => log.push(text),
      onRefused: () => {},
      onCursor: () => {},
      onRangeUsed: () => log.push('使った'),
    });
    return view;
  };

  it('使うと残り、次に開いた図には、本文より先に届く', async () => {
    let isUsed = false;
    const rangeUse = {
      isUsed: () => isUsed,
      markUsed: async () => {
        isUsed = true;
      },
    };
    const first: string[] = [];
    const view = open(first, rangeUse);
    view.start();
    await settle();
    expect(first).toEqual(['本文']);
    view.markRangeUsed();
    await settle();
    expect(isUsed).toBe(true);

    const second: string[] = [];
    open(second, rangeUse).start();
    await settle();
    expect(second).toEqual(['使った', '本文']);
  });
});
