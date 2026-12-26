import type {
  FlowGraph,
  FlowNode,
  RelationWord,
  RequirementField,
  RequirementKind,
} from '../domain/graph.ts';
import type { RequirementOperation } from '../domain/requirement-edit.ts';
import { type Text, text } from '../domain/text.ts';
import { Choice } from './Choice.tsx';
import type { LabelTarget } from './label-editing.ts';
import { useSay } from './language.ts';

const KINDS: readonly (readonly [RequirementKind, Text])[] = [
  ['requirement', text('Requirement', '要求')],
  ['functionalRequirement', text('Functional', '機能要求')],
  ['interfaceRequirement', text('Interface', 'インターフェース要求')],
  ['performanceRequirement', text('Performance', '性能要求')],
  ['physicalRequirement', text('Physical', '物理要求')],
  ['designConstraint', text('Design constraint', '設計制約')],
];
const NONE = ['', text('None', 'なし')] as const;
const RISKS: readonly (readonly [string, Text])[] = [
  NONE,
  ['low', text('Low', '低（low）')],
  ['medium', text('Medium', '中（medium）')],
  ['high', text('High', '高（high）')],
];
const METHODS: readonly (readonly [string, Text])[] = [
  NONE,
  ['analysis', text('Analysis', '分析（analysis）')],
  ['demonstration', text('Demonstration', '実演（demonstration）')],
  ['inspection', text('Inspection', '検査（inspection）')],
  ['test', text('Test', 'テスト（test）')],
];
const RELATIONS: readonly (readonly [RelationWord, Text])[] = [
  ['contains', text('Contains', '含む（contains）')],
  ['copies', text('Copies', '写す（copies）')],
  ['derives', text('Derives', '導く（derives）')],
  ['satisfies', text('Satisfies', '満たす（satisfies）')],
  ['verifies', text('Verifies', '検証する（verifies）')],
  ['refines', text('Refines', '詳しくする（refines）')],
  ['traces', text('Traces', 'たどる（traces）')],
];
/** 文字で書く項目。押すと、箱の中に編集欄を出す */
const WRITTEN: Readonly<
  Record<'requirement' | 'element', readonly (readonly [LabelTarget['kind'], Text])[]>
> = {
  requirement: [
    ['requirementId', text('ID', 'ID')],
    ['requirementText', text('Text', '本文')],
  ],
  element: [
    ['elementType', text('Type', '要素の種類')],
    ['docRef', text('Document reference', '参照先')],
  ],
};

type Props = {
  readonly graph: FlowGraph;
  readonly only: LabelTarget | undefined;
  readonly run: (op: RequirementOperation) => void;
  readonly onReverse: (edgeId: string) => void;
  readonly onEdit: (target: LabelTarget) => void;
};

// @trace SPEC-REQUIREMENT-004 SPEC-REQUIREMENT-005
/** 1 つだけ選んだ、要求・要素・関係の中身を変える欄。 */
export function RequirementTools({ graph, only, run, onReverse, onEdit }: Props) {
  const say = useSay();
  const edge = only?.kind === 'edge' ? graph.edges.find((e) => e.id === only.id) : undefined;
  if (edge?.requirement)
    return (
      <>
        <Choice
          name={text('Relation', '関係')}
          value={edge.requirement}
          options={RELATIONS}
          other={undefined}
          onChange={(relation) =>
            run({ kind: 'setRequirementRelation', edgeId: edge.id, relation })
          }
        />
        <button
          type="button"
          data-tip={say(
            text('Swap the start and the end of the relation', '関係の始点と終点を逆にする'),
          )}
          onClick={() => onReverse(edge.id)}
        >
          {say(text('Reverse', '向きを逆にする'))}
        </button>
      </>
    );
  const node = only?.kind === 'node' ? graph.nodes.find((n) => n.id === only.id) : undefined;
  return node ? <BoxTools node={node} run={run} onEdit={onEdit} /> : null;
}

function BoxTools({ node, run, onEdit }: Pick<Props, 'run' | 'onEdit'> & { node: FlowNode }) {
  const say = useSay();
  const { id: nodeId, requirement } = node;
  if (!requirement) return null;
  const { kind, fields } = requirement;
  const set = (field: RequirementField) => (value: string) =>
    run({ kind: 'setRequirementField', nodeId, field, value });
  return (
    <>
      {kind !== 'element' && (
        <Choice
          name={text('Kind', '要求の種類')}
          value={kind}
          options={KINDS}
          other={undefined}
          onChange={(type) => run({ kind: 'setRequirementKind', nodeId, type })}
        />
      )}
      {WRITTEN[kind === 'element' ? 'element' : 'requirement'].map(([field, name]) => (
        <button
          key={field}
          type="button"
          data-tip={say(text('Edit this item in the box', '箱の中の、この項目を書き換える'))}
          onClick={() => onEdit({ kind: field, id: nodeId })}
        >
          {say(name)}
        </button>
      ))}
      {kind !== 'element' && (
        <>
          <Choice
            name={text('Risk', 'リスク')}
            value={fields.risk ?? ''}
            options={RISKS}
            other={undefined}
            onChange={set('risk')}
          />
          <Choice
            name={text('Verification', '検証方法')}
            value={fields.verifyMethod ?? ''}
            options={METHODS}
            other={undefined}
            onChange={set('verifyMethod')}
          />
        </>
      )}
    </>
  );
}
