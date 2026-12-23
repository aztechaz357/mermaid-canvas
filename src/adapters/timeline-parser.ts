import { parseTimeline } from '@mermaid-js/diagram-timeline/language';
import type { FlowGraph, FlowNode, Range, TimelineDetails, TimelineItem } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { copyRange, lockedLabel, toPlainLabel } from './mermaid-text.ts';

// @trace SPEC-TIMELINE-001 SPEC-TIMELINE-007
export function parseTimelineDiagram(source: string) {
  const { ast, model, diagnostics } = parseTimeline(source);
  const nodes: FlowNode[] = [];
  const sections: TimelineDetails['sections'][number][] = [];
  const periods: (TimelineItem & { section: number; events: TimelineItem[] })[] = [];
  const settings: string[] = [];
  const hidden: Text[] = [];
  let header: Range | null = null;
  let lastStatement: Range | null = null;
  let ambiguous = false;
  let formatted = false;
  for (const s of ast.children) {
    const range = copyRange(s.range);
    if (s.type === 'Header') {
      header = range;
      settings.push(source.slice(0, range.start));
      continue;
    }
    lastStatement = range;
    const written = source.slice(range.start, range.end);
    const label = toPlainLabel(s.text.trim());
    const locked = lockedLabel(false, label);
    formatted ||= !!locked;
    if (s.type === 'Section') {
      sections.push({ title: label, range });
      continue;
    }
    if (s.type !== 'Period' && s.type !== 'Event') {
      settings.push(written);
      continue;
    }
    // 文字参照の展開後は長さが変わるので、原文から区切りと空白を除く。
    const raw = s.type === 'Event' ? written.slice(1) : written;
    const start = range.end - raw.trimStart().length;
    const name = { start, end: start + raw.trim().length };
    const item = { id: s.id, label, range, name, ambiguous: !label || /%%|[\r\n]/.test(written) };
    ambiguous ||= item.ambiguous;
    if (s.type === 'Period') periods.push({ ...item, section: sections.length - 1, events: [] });
    else {
      const owner = periods[s.period ?? -1];
      if (!owner) continue;
      owner.events.push(item);
    }

    nodes.push({
      id: s.id,
      label,
      shape: 'rectangle',
      position: { value: null, blocks: [], mixed: false },
      mentions: [],
      labelPlace: locked ?? { kind: 'written', range: name },
    });
  }
  if (/^\s*config\s*:/im.test(source.slice(0, header?.start ?? 0)) || /^\s*%%\{/m.test(source))
    hidden.push(
      text(
        'Preview rendering settings in Mermaid',
        '描画設定は「Mermaid で確認」で確認してください',
      ),
    );
  if (ast.children.filter((s) => s.type === 'Title').length > 1)
    hidden.push(text('Only the last title is shown', '題が複数あるため、最後の題だけを表示します'));
  if (model.accTitle || model.accDescr)
    hidden.push(
      text(
        'Accessibility descriptions (accTitle, accDescr) are kept in the code',
        '読み上げ用の説明（accTitle、accDescr）はコードに残ります',
      ),
    );
  if (ambiguous)
    hidden.push(
      text(
        'Check empty labels and inline %% in the code',
        '空の文字や行の途中の %% はコードで確認してください',
      ),
    );
  if (formatted)
    hidden.push(text('HTML formatting is not displayed', 'HTML の書式は表示できません'));
  const vertical = model.direction === 'TD';
  const graph: FlowGraph = {
    direction: vertical ? 'TB' : 'LR',
    nodes,
    edges: [],
    frames: [],
    statements: [],
    header,
    lastStatement,
    timeline: {
      title: toPlainLabel(model.title?.trim() ?? ''),
      vertical,
      periods,
      sections,
      settings,
      hidden,
    },
  };
  return { graph, diagnostics };
}
