import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

/** `index` 番目の矢印のラベルを変える。 */
function relabel(source: string, index: number, label: string) {
  const { graph } = mermaidParser.parse(source);
  const edgeId = graph.edges[index]?.id ?? 'なし';
  const plan = planEdit(source, graph, { kind: 'relabelEdge', edgeId, label });
  return plan.ok ? applyEdits(source, plan.edits) : plan;
}
const refused = {
  ok: false,
  reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
};

// @verifies SPEC-EDIT-004 SPEC-EDIT-013
describe('IT-EDGE 矢印のラベルの書き換え', () => {
  it.each([
    ['足す', '-->', 'はい', '-->|はい|'],
    ['記号を含む文字を足す', '-->', 'a|b', '-->|"a|b"|'],
    ['ほかの線にも足す', '-.->', 'x', '-.->|x|'],
    ['変える', '-->|x|', 'y', '-->|y|'],
    ['引用符は残す', '-->|"x"|', 'y', '-->|"y"|'],
    ['線の間に書いた文字を変える', '-- x -->', 'y', '-- y -->'],
    ['線の間の文字にも記号を使える', '-- x -->', 'a --> b', '-- "a --#gt; b" -->'],
    ['空にすると消える', '-->|x|', '', '-->'],
    ['空白だけでも消える', '--> | x |', '  ', '-->'],
    ['線の間に書いた文字を消す', '-- x --->', '', '--->'],
    ['ほかの線の文字も消せる', '==>|x|', '', '==>'],
    ['ないものを消しても変わらない', '-->', '', '-->'],
  ])('%s', (_name, before, label, after) => {
    const around = (arrow: string) => `flowchart TD\n  %% メモ\n  A[a]  ${arrow}  B --> C\n`;
    expect(relabel(around(before), 0, label)).toBe(around(after));
  });

  it('続けて書いた矢印のうち、指定したものだけを変える', () => {
    expect(relabel('flowchart TD\n  A --> B --> C\n', 1, 'x')).toBe(
      'flowchart TD\n  A --> B -->|x| C\n',
    );
  });

  it.each([
    ['& で複数の矢印をまとめた形', 'A --> B & C', 'x'],
    ['Markdown のラベル', 'A -->|"`x`"| B', 'y'],
    ['HTML を含むラベル', 'A -->|"<b>x</b>"| B', 'y'],
    ['点線の間に書いた文字を消す', 'A -. x .-> B', ''],
    ['ない矢印', 'A', 'x'],
  ])('%s は、理由を出して断る', (_name, written, label) => {
    expect(relabel(`flowchart TD\n  ${written}\n`, 0, label)).toEqual(refused);
  });

  it('どんな文字を入れても読み戻せ、消せば矢印だけが残り、ほかは変わらない', async () => {
    const tricky = fc.constantFrom(
      ...['"', '#', '&', '`', '%%', '|', '-->', '--', '==', '-.', '<br>', '<b>', '[', ')', '}'],
      ...['\\n', '\n', ' ', 'end', 'x', 'o', '>', '$$', '@', 'あ', '😀', '1'],
    );
    const label = fc.array(tricky, { minLength: 1, maxLength: 7 }).map((a) => a.join(''));
    const arrow = fc.constantFrom(
      '-->',
      '-->|z|',
      '-->|"z"|',
      '-- z -->',
      '-- "z" -->',
      '==>',
      '==>|z|',
    );
    await fc.assert(
      fc.property(arrow, label, (written, text) => {
        const expected = text.trim().replace(/ *\n */g, '\n');
        fc.pre(expected !== '');
        const head = 'flowchart TD\n  A[a] ';
        const tail = ' B{b} -->|そのまま| C\n  linkStyle 0 stroke:red\n';
        const source = head + written + tail;
        const read = (s: string) => {
          const { graph, problems } = mermaidParser.parse(s);
          expect(problems).toEqual([]);
          return [graph.edges.map((e) => [e.id, e.kind, e.label]), graph.nodes.map((n) => n.label)];
        };
        const kind = written.startsWith('=') ? 'thick' : 'arrow';
        const want = (first: string) => [
          [
            ['e:A>B', kind, first],
            ['e:B>C', 'arrow', 'そのまま'],
          ],
          ['a', 'b', 'C'],
        ];
        for (const [next, shown] of [
          [text, expected],
          ['', ''],
        ] as const) {
          const after = relabel(source, 0, next);
          if (typeof after !== 'string') throw new Error(after.reason.en);
          expect(after.startsWith(head) && after.endsWith(tail)).toBe(true);
          expect(read(after)).toEqual(want(shown));
        }
      }),
      { numRuns: 1000 },
    );
  });
});
