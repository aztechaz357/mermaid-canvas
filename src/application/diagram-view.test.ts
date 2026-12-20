import { describe, expect, it } from 'vitest';
import type { FlowGraph, FlowNode } from '../domain/graph.ts';
import type { Problem } from './diagram-parser.ts';
import { nextView, unsupportedNotes } from './diagram-view.ts';

const node = (id: string, shape: FlowNode['shape'] = 'rectangle'): FlowNode => ({
  id,
  label: id,
  shape,
  labelPlace: { kind: 'absent', insertAt: 0 },
  position: { value: null, blocks: [], mixed: false },
  mentions: [],
});
const graph = (...nodes: FlowNode[]): FlowGraph => ({
  direction: 'TB',
  nodes,
  edges: [],
  subgraphIds: [],
  statements: [],
  lastStatement: null,
  header: null,
});
const problem = (severity: Problem['severity']): Problem => ({
  severity,
  message: '理由',
  range: { start: 0, end: 1 },
});

// @verifies SPEC-VIEW-011
describe('UT-VIEW 本文の変化と図の状態', () => {
  const good = nextView(null, { graph: graph(node('A')), problems: [] });

  it('正しい本文なら、その図を出す', () => {
    expect(good).toEqual({ graph: graph(node('A')), stale: false, problems: [] });
  });

  it('誤りがある間は、直近の正しい図を残し、誤りも返す', () => {
    const problems = [problem('error')];
    const broken = nextView(good, { graph: graph(), problems });
    expect(broken).toEqual({ graph: good.graph, stale: true, problems });
    const stillBroken = nextView(broken, { graph: graph(node('X')), problems });
    expect(stillBroken.graph).toBe(good.graph);
  });

  it('誤りを直すと、新しい図に替わる', () => {
    const broken = nextView(good, { graph: graph(), problems: [problem('error')] });
    const fixed = nextView(broken, { graph: graph(node('B')), problems: [] });
    expect(fixed).toEqual({ graph: graph(node('B')), stale: false, problems: [] });
  });

  it('警告だけなら、図を替える', () => {
    const view = nextView(good, { graph: graph(node('B')), problems: [problem('warning')] });
    expect(view.stale).toBe(false);
    expect(view.graph.nodes[0]?.id).toBe('B');
    expect(view.problems).toHaveLength(1);
  });

  it('最初から誤りがあるときは、読めた部分を出す', () => {
    const view = nextView(null, { graph: graph(node('A')), problems: [problem('error')] });
    expect(view.graph.nodes).toHaveLength(1);
    expect(view.stale).toBe(true);
  });
});

// @verifies SPEC-VIEW-013
describe('UT-NOTE まだ正確に表示できない要素', () => {
  it('なければ空', () => {
    expect(unsupportedNotes(graph(node('A')))).toEqual([]);
  });

  it('サブグラフ・ほかの形・ほかの線を知らせる', () => {
    const notes = unsupportedNotes({
      ...graph(node('A', 'other')),
      subgraphIds: ['S'],
      statements: [],
      edges: [
        {
          id: 'e',
          from: 'A',
          to: 'A',
          label: '',
          kind: 'other',
          labelPlace: { kind: 'absent', insertAt: 1 },
          arrowRange: { start: 0, end: 1 },
        },
      ],
    });
    expect(notes).toHaveLength(3);
  });
});
