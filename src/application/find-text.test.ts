import { describe, expect, it } from 'vitest';
import type { FlowEdge, FlowNode } from '../domain/graph.ts';
import { findText } from './find-text.ts';

const graphOf = (nodes: Record<string, string>, edges: Record<string, string> = {}) => ({
  nodes: Object.entries(nodes).map(([id, label]) => ({ id, label }) as FlowNode),
  edges: Object.entries(edges).map(([id, label]) => ({ id, label }) as FlowEdge),
});

// @verifies SPEC-VIEW-018
describe('UT-FIND 図の中の文字を探す', () => {
  it('ノードの名前と矢印の文字を、一部の文字で探す', () => {
    const graph = graphOf({ A: '受注を確かめる', B: '出荷', C: '受注の取消' }, { e: '受注 OK' });
    expect(findText(graph, '受注')).toEqual([
      { kind: 'node', id: 'A' },
      { kind: 'node', id: 'C' },
      { kind: 'edge', id: 'e' },
    ]);
    expect(findText(graph, '返品')).toEqual([]);
  });

  it('大文字と小文字、全角と半角、改行の違いを気にせずに探す', () => {
    const graph = graphOf({ A: 'ＡＰＩ サーバー', B: '画面を\n作る', C: 'user\nlist' });
    const ids = (query: string) => findText(graph, query).map((t) => t.id);
    expect(ids('api')).toEqual(['A']);
    expect(ids('ｻｰﾊﾞｰ')).toEqual(['A']);
    expect(ids('画面を作る')).toEqual(['B']);
    expect(ids('User List')).toEqual(['C']);
    expect(ids('(')).toEqual([]);
  });

  it('何も入れていないか、空白だけなら、何も見つけない', () => {
    const graph = graphOf({ A: 'a b' });
    expect(findText(graph, '')).toEqual([]);
    expect(findText(graph, ' 　')).toEqual([]);
  });
});
