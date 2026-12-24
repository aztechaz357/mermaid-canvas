import {
  C4_BOUNDARIES,
  type C4BoundaryOperation,
  isBoundaryMacro,
} from '../domain/c4-boundary-edit.ts';
import type { FlowGraph } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { Choice } from './Choice.tsx';

const NAMES: Readonly<Record<(typeof C4_BOUNDARIES)[number], Text>> = {
  Boundary: text('General', '一般（Boundary）'),
  Enterprise_Boundary: text('Enterprise', '企業（Enterprise）'),
  System_Boundary: text('System', 'システム（System）'),
  Container_Boundary: text('Container', 'コンテナ（Container）'),
};

// @trace SPEC-C4-009
/** 選んだ境界の種類を選ぶ欄。配置ノードは引数が違うので出さない。 */
export function C4BoundaryTools({
  graph,
  frameId,
  run,
}: {
  readonly graph: FlowGraph;
  readonly frameId: string;
  readonly run: (op: C4BoundaryOperation) => void;
}) {
  const macro = graph.c4?.boundaries.find((b) => b.id === frameId)?.macro ?? '';
  if (!isBoundaryMacro(macro)) return null;
  return (
    <Choice
      name={text('Boundary kind', '境界の種類')}
      value={macro}
      options={C4_BOUNDARIES.map((m) => [m, NAMES[m]] as const)}
      other={undefined}
      onChange={(next) => run({ kind: 'setC4Boundary', frameId, macro: next })}
    />
  );
}
