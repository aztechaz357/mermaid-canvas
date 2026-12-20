import { describe, expect, it } from 'vitest';
import {
  findProblems,
  type Group,
  readTags,
  type Spec,
  type TestCase,
} from '../../spec/tools/trace.ts';

const group = (specs: readonly Spec[], status = 'implemented'): Group => ({
  group: 'X',
  title: '例',
  summary: '例',
  requirements: [
    {
      id: 'REQ-X-01',
      text: 'できること',
      reason: '必要なため',
      status: status as 'implemented',
      specs,
    },
  ],
});
const spec = { id: 'SPEC-X-001', text: '〜する' };
const testCase: TestCase = {
  id: 'ST-X-01',
  title: 'できる',
  file: 'tests/e2e/x.spec.ts',
  specs: ['SPEC-X-001'],
};
const code = { symbol: 'x', file: 'src/x.ts', specs: ['SPEC-X-001'] };
const good = { groups: [group([spec])], tests: [testCase], code: [code] };

// @verifies SPEC-ARCH-002
describe('UT-TRACE 要求・仕様・テストのつながりの検査', () => {
  it('そろっていれば、何も言わない', () => {
    expect(findProblems(good)).toEqual([]);
  });

  it.each([
    ['検証のない仕様', { ...good, tests: [] }, 'SPEC-X-001: 検証するテストがない'],
    ['実装のない仕様', { ...good, code: [] }, 'SPEC-X-001: 実装の印がない'],
    [
      'ない仕様を指すテスト',
      { ...good, tests: [{ ...testCase, specs: ['SPEC-X-001', 'SPEC-X-009'] }] },
      'ST-X-01: 仕様 SPEC-X-009 がない',
    ],
    [
      'ない仕様を指す実装',
      { ...good, code: [{ ...code, specs: ['SPEC-X-001', 'SPEC-X-009'] }] },
      'src/x.ts の x: 仕様 SPEC-X-009 がない',
    ],
    [
      '仕様に結び付かないテスト',
      { ...good, tests: [testCase, { ...testCase, id: 'ST-X-02', specs: [] }] },
      'ST-X-02: 検証する仕様の印がない',
    ],
    [
      'ID の形が違うテスト',
      { ...good, tests: [testCase, { ...testCase, id: '' }] },
      'tests/e2e/x.spec.ts の「できる」: ID がないか、形が違う',
    ],
    [
      '重なった仕様の ID',
      { ...good, groups: [group([spec, spec])] },
      'SPEC-X-001: ID が重なっている',
    ],
    [
      'グループと違う ID',
      {
        ...good,
        groups: [group([spec, { id: 'SPEC-Y-001', text: '', kind: 'constraint' as const }])],
        tests: [{ ...testCase, specs: ['SPEC-X-001', 'SPEC-Y-001'] }],
      },
      'SPEC-Y-001: ID の形が違う',
    ],
    [
      'ない定数',
      { ...good, groups: [group([{ ...spec, params: ['limit'] }])] },
      'SPEC-X-001: 定数 limit がない',
    ],
  ])('%sを見つける', (_name, input, problem) => {
    expect(findProblems(input)).toEqual([problem]);
  });

  it('ブラウザのテストの番号が重なっていれば見つける', () => {
    const other = { ...testCase, title: '別の確認' };
    expect(findProblems({ ...good, tests: [testCase, other] })).toEqual([
      'ST-X-01: ID が重なっている',
    ]);
  });

  it('まだ作っていない仕様には、実装もテストも求めない', () => {
    expect(findProblems({ groups: [group([spec], 'planned')], tests: [], code: [] })).toEqual([]);
  });

  it('制約には、実装の印を求めない', () => {
    const constraint = { ...spec, kind: 'constraint' as const };
    expect(findProblems({ ...good, groups: [group([constraint])], code: [] })).toEqual([]);
  });

  it('印を、すぐ後ろの宣言と結び付ける', () => {
    const source = [
      '// @trace SPEC-A-001 SPEC-A-002',
      '/** 説明 */',
      'export async function run() {}',
      '',
      '// @trace SPEC-A-003',
      'export const value = 1;',
      '// @verifies SPEC-A-004',
      "test('ST-A-01 できる', () => {});",
    ].join('\n');
    expect(readTags(source, 'trace')).toEqual([
      { line: 3, symbol: 'run', specs: ['SPEC-A-001', 'SPEC-A-002'] },
      { line: 6, symbol: 'value', specs: ['SPEC-A-003'] },
    ]);
    expect(readTags(source, 'verifies')).toEqual([{ line: 8, symbol: '', specs: ['SPEC-A-004'] }]);
  });
});
