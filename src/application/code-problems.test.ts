import { describe, expect, it } from 'vitest';
import { mermaidParser, supportsDiagram } from '../adapters/mermaid-parser.ts';
import { codeProblems } from './code-problems.ts';

const problemsOf = (source: string) => codeProblems(source, mermaidParser, supportsDiagram);

/** 印の付く文字。1 行に収まる範囲だけを扱う。 */
function marked(source: string) {
  return problemsOf(source).map(({ start, end }) => {
    expect(end.line).toBe(start.line);
    return source.split(/\r?\n/)[start.line]?.slice(start.character, end.character);
  });
}

// @verifies SPEC-VSC-011 SPEC-VSC-012
describe('UT-PROBLEMS コードに出す誤り', () => {
  it('正しい本文には、何も出さない', () => {
    expect(problemsOf('flowchart TD\n  A --> B\n')).toEqual([]);
  });

  it('誤りの場所を、行と桁で返す', () => {
    expect(problemsOf('flowchart TD\n  A[甲] --> B\n  B --> [\n')).toMatchObject([
      { severity: 'error', start: { line: 2, character: 8 }, end: { line: 2, character: 9 } },
    ]);
  });

  it('CRLF のファイルでも、場所がずれない', () => {
    const source = 'flowchart TD\n  A --> B\n  B --> [\n';
    expect(problemsOf(source.replaceAll('\n', '\r\n'))).toEqual(problemsOf(source));
  });

  it.each([
    ['行の終わりで足りないときは、その前の語に付ける', 'stateDiagram-v2\n  [*] -->\n', '-->'],
    ['改行を指す誤りも、その前の語に付ける', 'sequenceDiagram\n  A->>\n', 'A->>'],
  ])('%s', (_name, source, expected) => {
    expect(marked(source)).toEqual([expected]);
  });

  it.each(['', ' \n\n', '%% メモ\n'])('書き始める前の本文 %j には、何も出さない', (source) => {
    expect(problemsOf(source)).toEqual([]);
  });

  it.each([
    'pie\n  "a" : 1\n',
    '---\ntitle: x\n---\nerDiagram\n  A ||--o{ B : x\n',
    'flowchrt TD\n  A --> B\n',
  ])('扱えない種類の図 %j は、誤りとはせず、1 つだけ知らせる', (source) => {
    const problems = problemsOf(source);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.severity).toBe('info');
    expect(['pie', 'erDiagram', 'flowchrt']).toContain(marked(source)[0]);
  });
});
