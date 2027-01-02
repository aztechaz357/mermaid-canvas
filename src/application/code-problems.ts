import type { Range } from '../domain/graph.ts';
import { SUPPORTED_DIAGRAMS } from '../domain/supported-diagrams.ts';
import { type Text, text } from '../domain/text.ts';
import type { DiagramParser, Problem } from './diagram-parser.ts';
import { positionOf } from './document-link.ts';

type Position = ReturnType<typeof positionOf>;

export type CodeProblem = {
  readonly severity: Problem['severity'] | 'info';
  /** Mermaid が返す理由は、英語の文字列のまま */
  readonly message: string | Text;
  readonly start: Position;
  readonly end: Position;
};

const unsupported = (kinds: string) =>
  text(
    `Canvext for Mermaid can show ${kinds}. It cannot show this one.`,
    `Canvext for Mermaid で図にできるのは、${kinds}です。この本文は図にできません。`,
  );
const UNSUPPORTED: Text = {
  en: unsupported(SUPPORTED_DIAGRAMS.en).en,
  ja: unsupported(SUPPORTED_DIAGRAMS.ja).ja,
};

/** 空白や改行だけの範囲には波線が見えないので、その前の語に付ける。 */
function visibleRange(source: string, range: Range): Range {
  if (source.slice(range.start, range.end).trim() !== '') return range;
  const before = source.slice(0, range.start).trimEnd();
  const word = /\S+$/.exec(before)?.[0] ?? '';
  return word ? { start: before.length - word.length, end: before.length } : range;
}

// @trace SPEC-VSC-011 SPEC-VSC-012
/** コードのエディタに出す誤り。Mermaid としては正しいかもしれない種類の図は、誤りとは呼ばない。 */
export function codeProblems(
  document: string,
  parser: DiagramParser,
  supports: (source: string) => boolean,
): readonly CodeProblem[] {
  const source = document.replaceAll('\r\n', '\n');
  const { problems } = parser.parse(source);
  const place = ({ start, end }: Range) => ({
    start: positionOf(source, start),
    end: positionOf(source, end),
  });
  if (supports(source)) {
    return problems.map(({ severity, message, range }) => ({
      severity,
      message,
      ...place(visibleRange(source, range)),
    }));
  }
  const kind = problems[0]?.range;
  // まだ何も書いていない
  if (!kind || source.slice(kind.start, kind.end).trim() === '') return [];
  return [{ severity: 'info', message: UNSUPPORTED, ...place(kind) }];
}
