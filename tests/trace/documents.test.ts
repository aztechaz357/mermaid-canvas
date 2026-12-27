import { describe, expect, it } from 'vitest';
import {
  casesSpec,
  requirementsSpec,
  specification,
  traceabilityMatrix,
} from '../../spec/tools/documents.ts';
import type { Group, TraceData } from '../../spec/tools/trace.ts';

const data: TraceData = {
  groups: [
    {
      group: 'X',
      title: '例',
      summary: '例',
      parameters: [{ name: 'limit', value: 5, unit: 'px', text: '上限' }],
      requirements: [
        {
          id: 'REQ-X-01',
          text: 'できること',
          reason: '必要なため',
          status: 'implemented',
          specs: [
            { id: 'SPEC-X-001', text: 'limit より短ければ断る', params: ['limit'] },
            { id: 'SPEC-X-002', text: '向きを守る', kind: 'constraint' },
          ],
        },
      ],
    },
  ],
  code: [
    { symbol: 'a', file: 'src/domain/a.ts', specs: ['SPEC-X-001'] },
    { symbol: 'b', file: 'src/domain/a.ts', specs: ['SPEC-X-001'] },
    { symbol: 'App', file: 'src/ui/App.tsx', specs: ['SPEC-X-001'] },
  ],
  tests: [
    { id: 'UT-A', title: '計算', file: 'src/domain/a.test.ts', specs: ['SPEC-X-001'] },
    { id: 'ST-A-01', title: '操作', file: 'tests/e2e/a.spec.ts', specs: ['SPEC-X-001'] },
    { id: 'SA-A', title: '検査', file: 'tests/static/a.test.ts', specs: ['SPEC-X-002'] },
  ],
};

// @verifies SPEC-ARCH-002
describe('UT-DOC 仕様書とマトリクスの中身', () => {
  it('仕様ごとに、上位の要求・定数・種別・検証の方法をまとめる', () => {
    const lines = specification(data, 'ja').split('\n');
    const of = (id: string) => lines.find((l) => l.includes(`[${id}]`));
    expect(of('SPEC-X-001')).toContain('`limit`（5 px）より短ければ断る');
    expect(of('SPEC-X-001')).toContain('REQ-X-01');
    expect(of('SPEC-X-001')).toContain('| 機能 | UT 1、ST 1 |');
    expect(of('SPEC-X-002')).toContain('| 制約 | SA 1 |');
  });

  it('仕様の番号から、仕様書とマトリクスの同じ仕様へ移れる', () => {
    const toSpecification = '[SPEC-X-001](specification.ja.md#spec-x-001)';
    expect(requirementsSpec(data, 'ja')).toContain(`| ${toSpecification} |`);
    expect(traceabilityMatrix(data, 'ja')).toContain(
      `<a id="spec-x-001"></a>**${toSpecification}**`,
    );
    expect(specification(data, 'ja')).toContain(
      '<a id="spec-x-001"></a>**[SPEC-X-001](traceability-matrix.ja.md#spec-x-001)**',
    );
    expect(traceabilityMatrix(data, 'en')).toContain('(specification.md#spec-x-001)');
  });

  it('英語でも、同じ中身を書く', () => {
    const line = specification(data, 'en')
      .split('\n')
      .find((l) => l.includes('[SPEC-X-001]'));
    expect(line).toContain('| Functional | UT 1, ST 1 |');
    expect(specification(data, 'en')).toContain('(requirements-spec.md#x)');
    expect(specification(data, 'ja')).toContain('(requirements-spec.ja.md#x)');
  });
});

// @verifies SPEC-ARCH-008
describe('UT-MATRIX 仕様とファイルの表', () => {
  const A = '[a.ts](../../src/domain/a.ts)';
  const APP = '[App.tsx](../../src/ui/App.tsx)';

  it('仕様とファイルの交わる所に、実装の印とテストの数を書く', () => {
    const lines = traceabilityMatrix(data, 'ja').split('\n');
    expect(lines).toContain(`| 仕様 | ${A} | ${APP} | UT | ST | SA |`);
    expect(lines).toContain('| [SPEC-X-001](#spec-x-001) | ● | ● | 1 | 1 |  |');
    expect(lines).toContain('| [SPEC-X-002](#spec-x-002) |  |  |  |  | 1 |');
    expect(traceabilityMatrix(data, 'en').split('\n')).toContain(
      `| Specification | ${A} | ${APP} | UT | ST | SA |`,
    );
  });

  it('ほかのグループのファイルを、列に出さない', () => {
    const specs = [{ id: 'SPEC-Y-001', text: '別のこと' }];
    const y: Group = {
      group: 'Y',
      title: '別の例',
      summary: '別',
      requirements: [{ id: 'REQ-Y-01', text: '別', reason: '別', status: 'implemented', specs }],
    };
    const code = [...data.code, { symbol: 'c', file: 'src/ui/c.ts', specs: ['SPEC-Y-001'] }];
    const both = { ...data, groups: [...data.groups, y], code };
    const lines = traceabilityMatrix(both, 'ja').split('\n');
    expect(lines).toContain(`| 仕様 | ${A} | ${APP} | UT | ST | SA |`);
    expect(lines).toContain('| 仕様 | [c.ts](../../src/ui/c.ts) | UT | ST | SA |');
  });

  it('同じ名前のファイルは、場所まで書く', () => {
    const code = [...data.code, { symbol: 'c', file: 'src/ui/a.ts', specs: ['SPEC-X-001'] }];
    expect(traceabilityMatrix({ ...data, code }, 'ja')).toContain(
      `| 仕様 | [src/domain/a.ts](../../src/domain/a.ts) | ${APP} | [src/ui/a.ts](../../src/ui/a.ts) |`,
    );
  });
});

// @verifies SPEC-ARCH-009
describe('UT-TESTLINK テストの番号のリンク', () => {
  it('マトリクスから、同じ言語のテスト仕様書の行へ移れる', () => {
    expect(traceabilityMatrix(data, 'ja')).toContain('[UT-A](test-spec.ja.md#ut-a)');
    expect(traceabilityMatrix(data, 'en')).toContain('[UT-A](test-spec.md#ut-a)');
    expect(casesSpec(data, 'ja')).toContain('| <a id="ut-a"></a>UT-A |');
  });

  it('1 つの番号を分け合うテストでは、移る先を 1 つだけにする', () => {
    const tests = data.tests.flatMap((t) => [t, { ...t, title: '続き' }]);
    expect(casesSpec({ ...data, tests }, 'ja').split('<a id="ut-a">')).toHaveLength(2);
  });
});
