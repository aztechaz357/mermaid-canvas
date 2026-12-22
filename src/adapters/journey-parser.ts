import { parseJourney } from '@mermaid-js/diagram-journey/language';
import type { FlowGraph, FlowNode, JourneyDetails, JourneyTask, Range } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { copyRange, lockedLabel, toPlainLabel } from './mermaid-text.ts';

/** 正規化で文字数が変わる文字参照があるため、区切りの位置は原文で求める。 */
function trimRange(source: string, start: number, end: number): Range {
  const written = source.slice(start, end);
  const left = start + written.length - written.trimStart().length;
  return { start: left, end: left + written.trim().length };
}

// @trace SPEC-JOURNEY-001 SPEC-JOURNEY-007
export function parseJourneyDiagram(source: string) {
  const { ast, model, diagnostics } = parseJourney(source);
  const rows: JourneyDetails['rows'][number][] = [];
  const tasks: JourneyTask[] = [];
  const nodes: FlowNode[] = [];
  const settings: string[] = [];
  const hidden: Text[] = [];
  let header: Range | null = null;
  let lastStatement: Range | null = null;
  let accessibility = false;
  for (const s of ast.children) {
    const range = copyRange(s.range);
    if (s.type === 'Header') {
      header = range;
      continue;
    }
    lastStatement = range;
    if (s.type === 'Section') {
      rows.push({ id: null, title: toPlainLabel(s.name.trim()), range });
      continue;
    }
    if (s.type !== 'Task') {
      settings.push(source.slice(range.start, range.end));
      accessibility ||= s.type !== 'Title';
      continue;
    }
    const written = source.slice(range.start, range.end);
    const colon = written.indexOf(':');
    const second = written.indexOf(':', colon + 1);
    const separator = second < 0 ? null : range.start + second;
    const scoreRange = trimRange(source, range.start + colon + 1, separator ?? range.end);
    const title = toPlainLabel(s.name.trim());
    const actors = s.people.filter(Boolean).map(toPlainLabel);
    const ambiguous =
      colon < 0 ||
      written.includes('%%') ||
      (second >= 0 && written.includes(':', second + 1)) ||
      actors.length !== s.people.length;
    const task: JourneyTask = {
      id: s.id,
      title,
      range,
      score: s.score,
      scoreRange,
      actors,
      separator,
      actorRanges: s.children.map((c) => copyRange(c.range)),
      ambiguous,
    };
    tasks.push(task);
    rows.push(task);
    const name = trimRange(source, range.start, range.start + colon);
    nodes.push({
      id: s.id,
      label: title,
      shape: 'task',
      position: { value: null, blocks: [], mixed: false },
      mentions: [],
      labelPlace: lockedLabel(false, title) ?? { kind: 'written', range: name },
    });
  }
  if (accessibility)
    hidden.push(
      text(
        'Accessibility descriptions (accTitle, accDescr) are kept in the code',
        '読み上げ用の説明（accTitle、accDescr）はコードに残ります',
      ),
    );
  if (tasks.some((t) => !Number.isFinite(t.score) || t.score < 0 || t.score > 5))
    hidden.push(
      text(
        'Scores outside 0–5 or invalid scores are marked with a question mark',
        '0〜5 の範囲外や読み取れない点数には「?」を表示します',
      ),
    );
  if (tasks.some((t) => t.ambiguous))
    hidden.push(
      text(
        'Check extra fields, empty names or inline %% in the code',
        '余分な欄、空の名前、行の途中の %% はコードで確認してください',
      ),
    );
  const graph: FlowGraph = {
    direction: 'LR',
    nodes,
    edges: [],
    frames: [],
    statements: [],
    header,
    lastStatement,
    journey: { title: toPlainLabel(model.title?.trim() ?? ''), tasks, rows, settings, hidden },
  };
  return { graph, diagnostics };
}
