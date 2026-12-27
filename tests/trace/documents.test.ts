import { describe, expect, it } from 'vitest';
import { requirementsSpec, specification, traceabilityMatrix } from '../../spec/tools/documents.ts';
import type { TraceData } from '../../spec/tools/trace.ts';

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

  it('仕様とモジュールの交わる所に、実装とテストの数を書く', () => {
    const lines = traceabilityMatrix(data, 'ja').split('\n');
    expect(lines).toContain('| 仕様 | domain | ui | UT | ST | SA |');
    expect(lines).toContain('| [SPEC-X-001](#spec-x-001) | ●2 | ●1 | ○1 | ○1 |  |');
    expect(lines).toContain('| [SPEC-X-002](#spec-x-002) |  |  |  |  | ○1 |');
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
    expect(traceabilityMatrix(data, 'en').split('\n')).toContain(
      '| Specification | domain | ui | UT | ST | SA |',
    );
    expect(specification(data, 'en')).toContain('(requirements-spec.md#x)');
    expect(specification(data, 'ja')).toContain('(requirements-spec.ja.md#x)');
  });
});
