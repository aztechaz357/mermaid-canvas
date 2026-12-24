import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const chart = (...lines: string[]) =>
  ['classDiagram', ...lines.map((l) => `  ${l}`), ''].join('\n');
const read = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(hasErrors(outcome)).toBe(false);
  return outcome.graph;
};
/** 操作した後の本文。断られたら `断る: 理由` */
function attempt(source: string, op: GraphOperation): string {
  const { graph } = mermaidParser.parse(source);
  const plan = planEdit(source, graph, op);
  if (!plan.ok) return `断る: ${plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  const outcome = mermaidParser.parse(after);
  if (hasErrors(outcome)) return `誤り: ${after}`;
  return isExpectedEdit(graph, outcome.graph, op) ? after : `違う図: ${after}`;
}
const wrap = (source: string, ...nodeIds: string[]) =>
  attempt(source, { kind: 'wrapNodes', nodeIds, frameId: 'N1', title: '社内' });
const place = (source: string, namespace: string | null, ...nodeIds: string[]) =>
  attempt(source, {
    kind: 'placeInNamespace',
    nodeIds,
    namespace: namespace && `namespace ${namespace}`,
  });
const relabel = (source: string, id: string, label: string) =>
  attempt(source, { kind: 'relabelFrame', frameId: `namespace ${id}`, label });
const unwrap = (source: string, id: string) =>
  attempt(source, { kind: 'removeFrame', frameId: `namespace ${id}` });

// @verifies SPEC-CLASS-012
describe('IT-CLNS クラスを namespace に入れ、出す', () => {
  it('続けて宣言したクラスは、その場で囲む', () => {
    const code = chart('class A {', '  +x int', '}', '%% メモ', 'class B', 'A --> B');
    expect(wrap(code, 'B', 'A')).toBe(
      chart(
        ...['namespace N1["社内"] {', '  class A {', '    +x int', '  }', '  %% メモ', '  class B'],
        ...['}', 'A --> B'],
      ),
    );
    expect(wrap(code.replaceAll('\n', '\r\n'), 'B')).toBe(
      code
        .replace('  class B', '  namespace N1["社内"] {\n    class B\n  }')
        .replaceAll('\n', '\r\n'),
    );
  });

  it('離れたクラスと、宣言のないクラスは、最後に足した namespace に名前を書く', () => {
    const code = chart('class A~T~ {', '  +x', '}', 'A --> B', 'class C');
    expect(wrap(code, 'A', 'B')).toBe(
      `${code}  namespace N1["社内"] {\n    class A\n    class B\n  }\n`,
    );
  });

  it('同じ namespace の中のクラスは、その中で囲む', () => {
    const code = chart('namespace P {', '  class A', '  class B', '  class C', '}');
    expect(wrap(code, 'A', 'C')).toBe(
      chart(
        ...['namespace P {', '  class B', '  namespace N1["社内"] {'],
        ...['    class A', '    class C', '  }', '}'],
      ),
    );
    expect(wrap(chart('namespace P {', '  class A', '}', 'class B'), 'A', 'B')).toMatch(/^断る/);
    expect(wrap(chart('namespace N1 {', '  class A', '}', 'class B'), 'B')).toMatch(/^断る/);
  });

  it('今ある namespace に、宣言ごと移す', () => {
    const code = chart(
      ...['namespace P {', '  class A {', '    +x', '  }', '  class B', '}'],
      ...['namespace Q {', '  class C', '}', 'A --> D', 'note for A "m"'],
    );
    expect(place(code, 'Q', 'A', 'D')).toBe(
      chart(
        ...['namespace P {', '  class B', '}'],
        ...['namespace Q {', '  class C', '  class A {', '    +x', '  }', '  class D', '}'],
        ...['A --> D', 'note for A "m"'],
      ),
    );
    expect(place(code, null, 'A')).toBe(
      chart(
        ...['namespace P {', '  class B', '}', 'class A {', '  +x', '}'],
        ...['namespace Q {', '  class C', '}', 'A --> D', 'note for A "m"'],
      ),
    );
  });

  it('中が空になる namespace は、コメントを残して外す', () => {
    const code = chart('namespace P {', '  %% メモ', '  class A', '}', 'class B', 'A --> B');
    expect(place(code, null, 'A')).toBe(chart('  %% メモ', 'class A', 'class B', 'A --> B'));
  });

  it('namespace の中に、クラスを足す', () => {
    const code = chart('namespace P {', '  class A', '}');
    const add = (parent: string) =>
      attempt(code, { kind: 'addNode', nodeId: 'N1', label: '新', shape: 'class', parent });
    expect(add('namespace P')).toBe(chart('namespace P {', '  class A', '  class N1["新"]', '}'));
    expect(add('namespace X')).toMatch(/^断る/);
  });

  it('() で書いたインターフェースは囲めない', () => {
    const code = chart('class A', 'I ()-- A');
    const id = read(code).nodes.find((n) => n.shape !== 'class')?.id ?? '';
    expect(wrap(code, id)).toMatch(/^断る/);
    expect(place(chart('namespace P {', '  class A', '}', 'I ()-- A'), 'P', id)).toMatch(/^断る/);
  });
});

// @verifies SPEC-CLASS-013
describe('IT-CLNSFRAME namespace の表示名を変え、枠だけを外す', () => {
  it('表示名だけを変え、名前は残す', () => {
    const code = chart('namespace P.Q {', '  class A', '}');
    const named = code.replace('Q {', 'Q["倉庫 #quot;東#quot;"] {');
    expect(relabel(code, 'P.Q', '倉庫 "東"')).toBe(named);
    expect(relabel(named, 'P.Q', '店')).toBe(code.replace('Q {', 'Q["店"] {'));
    expect(relabel(code, 'P.Q', ' ')).toMatch(/^断る/);
    // 何か所にも書いてあれば、出ている名前のほうを変える
    const twice = chart(
      ...['namespace P["a"] {', '  class A', '}'],
      ...['namespace P["b"] {', '  class B', '}', 'namespace P {', '  class C', '}'],
    );
    expect(relabel(twice, 'P', 'c')).toBe(twice.replace('"b"', '"c"'));
  });

  it('枠を外しても、クラス・線・メモ・コメントが残る', () => {
    const code = chart(
      ...['namespace P["店"] {', '  class A {', '    +x', '  }', '  %% メモ', '  note "m"', '}'],
      ...['A --> B', 'namespace P {', '  class B', '}'],
    ).replaceAll('\n', '\r\n');
    expect(unwrap(code, 'P')).toBe(
      chart(...['class A {', '  +x', '}', '%% メモ', 'note "m"', 'A --> B', 'class B']).replaceAll(
        '\n',
        '\r\n',
      ),
    );
  });

  it('囲んで外すと、もとに戻る', () => {
    const code = chart('class A {', '  +x', '}', 'A --> B', 'class C');
    expect(unwrap(wrap(code, 'A', 'C'), 'N1')).toBe(code);
  });

  it('入れ子と、点でつないだ名前では、外す枠の名前だけを除く', () => {
    const code = chart(
      ...['namespace P {', '  class A', '  namespace Q {', '    class B', '  }', '}'],
      ...['namespace P.Q.R["r"] {', '  class C', '}'],
    );
    expect(unwrap(code, 'P')).toBe(
      chart(
        ...['class A', 'namespace Q {', '  class B', '}'],
        ...['namespace Q.R["r"] {', '  class C', '}'],
      ),
    );
    expect(unwrap(code, 'P.Q')).toBe(
      chart(
        ...['namespace P {', '  class A', '  class B', '}'],
        ...['namespace P.R["r"] {', '  class C', '}'],
      ),
    );
    expect(unwrap(code, 'P.Q.R')).toBe(code.replace('P.Q.R["r"]', 'P.Q'));
  });
});

// @verifies SPEC-CLASS-014
describe('IT-CLNSNAME 名前がぶつかる変更は、枠を外さない', () => {
  it('中の namespace がほかと同じ名前になるときは断る', () => {
    const code = chart(
      ...['namespace P {', '  namespace Q {', '    class A', '  }', '}'],
      ...['namespace Q {', '  class B', '}'],
    );
    expect(unwrap(code, 'P')).toMatch(/^断る: .*Q/);
  });

  it('クラスがほかの namespace にも書いてあれば断る', () => {
    const code = chart('namespace P {', '  class A', '}', 'namespace Q {', '  class A', '}');
    expect(unwrap(code, 'Q')).toMatch(/^断る: .*A/);
  });

  it('クラスと同じ名前の namespace は、クラスと別に扱う', () => {
    const code = chart('class P', 'namespace P {', '  class A', '}', 'style P fill:red', 'A --> P');
    expect(unwrap(code, 'P')).toBe(chart('class P', 'class A', 'style P fill:red', 'A --> P'));
  });

  it('でたらめな本文でも、囲む・移す・外すで、ほかの所は変わらない', async () => {
    const id = fc.constantFrom('A', 'B', 'C', 'D');
    const inner: fc.Arbitrary<string[]> = fc.oneof(
      id.map((a) => [`class ${a}`]),
      id.map((a) => [`class ${a}["名 ${a}"] {`, '  +x int', '}']),
      fc.constantFrom('%% メモ', 'note "m"').map((l) => [l]),
    );
    const space = fc.constantFrom('P', 'Q', 'P.Q', 'P["店"]', 'Q.R["r"]', 'A');
    const block = (body: fc.Arbitrary<string[][]>) =>
      fc
        .tuple(space, body)
        .map(([n, b]) => [`namespace ${n} {`, ...b.flat().map((l) => `  ${l}`), '}']);
    const flat = block(fc.array(inner, { minLength: 1, maxLength: 3 }));
    const line = fc.oneof(
      { weight: 3, arbitrary: inner },
      { weight: 3, arbitrary: flat },
      block(fc.tuple(flat, inner)),
      fc.tuple(id, id).map(([a, b]) => [`${a} --> ${b} : 線`]),
      id.map((a) => [`style ${a} fill:red`]),
      id.map((a) => [`note for ${a} "x"`]),
    );
    const source = fc
      .tuple(fc.array(line, { minLength: 1, maxLength: 7 }), fc.constantFrom('\n', '\r\n'))
      .map(([lines, eol]) => chart(...lines.flat()).replaceAll('\n', eol));
    const failures: string[] = [];
    let accepted = 0;
    await fc.assert(
      fc.property(source, fc.nat(), fc.nat(), fc.nat(4), (text, n, m, kind) => {
        const before = mermaidParser.parse(text);
        const { nodes, frames } = before.graph;
        fc.pre(!hasErrors(before) && nodes.length > 0);
        const from = n % nodes.length;
        const nodeIds = nodes.slice(from, from + 1 + (m % 2)).map((x) => x.id);
        const frameId = frames[m % Math.max(1, frames.length)]?.id;
        const op: GraphOperation | null | undefined = [
          { kind: 'wrapNodes', nodeIds, frameId: 'N1', title: 'a "b" <c' } as const,
          { kind: 'placeInNamespace', nodeIds, namespace: null } as const,
          frameId ? ({ kind: 'placeInNamespace', nodeIds, namespace: frameId } as const) : null,
          frameId ? ({ kind: 'removeFrame', frameId } as const) : null,
          frameId ? ({ kind: 'relabelFrame', frameId, label: 'a]; "b"' } as const) : null,
        ][kind];
        if (!op) return;
        const after = attempt(text, op);
        if (after.startsWith('断る')) return;
        if (/^(誤り|違う図)/.test(after)) {
          failures.push(`${JSON.stringify(op)}\n${text}\n=> ${after}`);
          return;
        }
        accepted++;
        expect(after.match(/%% メモ/g)).toEqual(text.match(/%% メモ/g));
        expect(after.replaceAll('\r\n', '').includes('\n')).toBe(!text.includes('\r\n'));
      }),
      { numRuns: 2000 },
    );
    expect(accepted).toBeGreaterThan(500);
    // 残りは、クラスより先に書いた `style` の効き方が変わるときなど。読み直しで見つけて断る
    expect(failures.length / accepted, failures.slice(0, 3).join('\n\n')).toBeLessThan(0.05);
  });
});
