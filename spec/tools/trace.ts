/** 要求・仕様・実装・テストの、つながりの検査。ファイルの読み書きはしない。 */

export type Spec = {
  readonly id: string;
  readonly text: string;
  /** 構造や性質の制約。決まった実装の場所がないので、印を求めない */
  readonly kind?: 'constraint';
  readonly params?: readonly string[];
};

type BaseRequirement = {
  readonly id: string;
  readonly text: string;
  readonly reason: string;
  readonly description?: string;
  readonly specs?: readonly Spec[];
};

export type Requirement = BaseRequirement & {
  readonly status: 'implemented' | 'planned';
  /** まだ作っていない要求の Issue 番号 */
  readonly issue?: number;
  readonly children?: readonly BaseRequirement[];
};

export type Parameter = {
  readonly name: string;
  readonly value: number | string;
  readonly unit: string;
  readonly text: string;
};

export type Group = {
  readonly group: string;
  readonly title: string;
  readonly summary: string;
  readonly parameters?: readonly Parameter[];
  readonly requirements: readonly Requirement[];
};

/** テスト仕様書の 1 行。Vitest では describe 1 つ、Playwright では test 1 つ。 */
export type TestCase = {
  readonly id: string;
  readonly title: string;
  readonly file: string;
  readonly specs: readonly string[];
  /** describe の中のテストの名前 */
  readonly details?: readonly string[];
};

export type Implementation = {
  readonly symbol: string;
  readonly file: string;
  readonly specs: readonly string[];
};

export type TraceData = {
  readonly groups: readonly Group[];
  readonly tests: readonly TestCase[];
  readonly code: readonly Implementation[];
};

export type PlacedSpec = {
  readonly spec: Spec;
  readonly group: Group;
  readonly requirement: Requirement;
  /** 仕様が直接ぶら下がる要求の ID */
  readonly parentId: string;
};

export function allSpecs(groups: readonly Group[]): PlacedSpec[] {
  return groups.flatMap((group) =>
    group.requirements.flatMap((requirement) =>
      [requirement, ...(requirement.children ?? [])].flatMap((parent) =>
        (parent.specs ?? []).map((spec) => ({ spec, group, requirement, parentId: parent.id })),
      ),
    ),
  );
}

const duplicates = (ids: readonly string[]) => [
  ...new Set(ids.filter((id, i) => ids.indexOf(id) !== i)),
];

// @trace SPEC-ARCH-002
/** 見つけた問題を、利用者に見せる文で返す。 */
export function findProblems({ groups, tests, code }: TraceData): string[] {
  const placed = allSpecs(groups);
  const known = new Set(placed.map(({ spec }) => spec.id));
  const problems: string[] = [];

  for (const { group, requirements } of groups) {
    for (const r of requirements) {
      if (!new RegExp(`^REQ-${group}-\\d{2}$`).test(r.id)) problems.push(`${r.id}: ID の形が違う`);
      for (const { id } of r.children ?? []) {
        if (!new RegExp(`^${r.id}-\\d{2}$`).test(id)) problems.push(`${id}: ID の形が違う`);
      }
    }
  }
  const requirementIds = groups.flatMap(({ requirements }) =>
    requirements.flatMap((r) => [r.id, ...(r.children ?? []).map((c) => c.id)]),
  );
  // Vitest の ID は、1 つのファイルの中でなら、いくつかの describe で分け合ってよい
  const testKeys = new Map<string, string>();
  for (const { id, title, file } of tests) {
    if (id === '') continue;
    const key = id.startsWith('ST-') ? `${file}/${title}` : file;
    if (testKeys.has(id) && testKeys.get(id) !== key) problems.push(`${id}: ID が重なっている`);
    testKeys.set(id, key);
  }
  for (const id of duplicates([...requirementIds, ...placed.map(({ spec }) => spec.id)])) {
    problems.push(`${id}: ID が重なっている`);
  }

  const checked = new Set<string>();
  for (const { spec, group, requirement } of placed) {
    if (checked.has(spec.id)) continue;
    checked.add(spec.id);
    const { id } = spec;
    if (!new RegExp(`^SPEC-${group.group}-\\d{3}$`).test(id)) problems.push(`${id}: ID の形が違う`);
    for (const name of spec.params ?? []) {
      if (!group.parameters?.some((p) => p.name === name)) {
        problems.push(`${id}: 定数 ${name} がない`);
      }
    }
    if (requirement.status === 'planned') continue;
    if (!tests.some((t) => t.specs.includes(id))) problems.push(`${id}: 検証するテストがない`);
    if (spec.kind !== 'constraint' && !code.some((c) => c.specs.includes(id))) {
      problems.push(`${id}: 実装の印がない`);
    }
  }

  for (const { id, title, file, specs } of tests) {
    if (id === '') {
      problems.push(`${file} の「${title}」: ID がないか、形が違う`);
      continue;
    }
    if (specs.length === 0) problems.push(`${id}: 検証する仕様の印がない`);
    for (const s of specs) if (!known.has(s)) problems.push(`${id}: 仕様 ${s} がない`);
  }
  for (const { symbol, file, specs } of code) {
    for (const s of specs) {
      if (!known.has(s)) problems.push(`${file} の ${symbol}: 仕様 ${s} がない`);
    }
  }
  return problems;
}

export type Tag = {
  /** 印の付いた宣言の行。1 から */
  readonly line: number;
  readonly symbol: string;
  readonly specs: readonly string[];
};

/** `// @trace SPEC-…` のような印を、すぐ後ろの宣言と結び付ける。 */
export function readTags(source: string, kind: 'trace' | 'verifies'): Tag[] {
  const lines = source.split(/\r?\n/);
  return lines.flatMap((text, i) => {
    const tag = /^\s*\/\/ @(trace|verifies) (.+)$/.exec(text);
    if (tag?.[1] !== kind) return [];
    const next = lines.findIndex((l, j) => j > i && !/^\s*(\/\/|\/\*|\*|$)/.test(l));
    const symbol = /(?:function|const) (\w+)/.exec(lines[next] ?? '')?.[1] ?? '';
    return [{ line: next + 1, symbol, specs: (tag[2] ?? '').trim().split(/\s+/) }];
  });
}
