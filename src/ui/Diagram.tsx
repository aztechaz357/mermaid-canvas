import {
  Background,
  BaseEdge,
  ConnectionLineType,
  Controls,
  type Edge,
  EdgeLabelRenderer,
  type EdgeProps,
  type FitViewOptions,
  Handle,
  MarkerType,
  type Node,
  type NodeProps,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useConnection,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useContext, useEffect, useMemo, useState } from 'react';
import type { GraphLayout, Point } from '../application/layout-engine.ts';
import type { Direction, FlowGraph, NodeShape } from '../domain/graph.ts';
import type { WritableShape } from '../domain/plan-edit.ts';
import { LabelField } from './LabelField.tsx';
import { LabelEditingContext, type LabelTarget } from './label-editing.ts';
import { middleOf, routePath } from './route-path.ts';

type ShapeNode = Node<{ label: string; shape: NodeShape; direction: Direction }, 'shape'>;
/** `anchor` は文字を置く場所。文字がなければ線の中ほど */
type RoutedEdge = Edge<{ path: string; label: string; anchor: Point }, 'routed'>;

/** 矢印が入る側と、出る側。 */
const SIDES: Readonly<Record<Direction, readonly [Position, Position]>> = {
  TB: [Position.Top, Position.Bottom],
  BT: [Position.Bottom, Position.Top],
  LR: [Position.Left, Position.Right],
  RL: [Position.Right, Position.Left],
};

const ADDABLE: readonly (readonly [WritableShape, string])[] = [
  ['rectangle', '四角'],
  ['rounded', '角丸'],
  ['diamond', 'ひし形'],
];

function ShapeNodeView({ id, data }: NodeProps<ShapeNode>) {
  const [inSide, outSide] = SIDES[data.direction];
  // つなぐ先を選んでいる間は、ノードのどこで離してもつながるように、受け口を全体に広げる
  const canReceive = useConnection((c) => c.inProgress && c.fromNode.id !== id);
  const { target, commit, cancel } = useContext(LabelEditingContext);
  return (
    <div className={`shape shape-${data.shape}`}>
      {data.shape === 'diamond' && (
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points="50,0 100,50 50,100 0,50" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <Handle
        type="target"
        position={inSide}
        isConnectableStart={false}
        className={canReceive ? 'receiving' : ''}
      />
      {target?.kind === 'node' && target.id === id ? (
        <LabelField
          initialLabel={data.label}
          onCommit={(label) => commit({ kind: 'node', id }, label)}
          onCancel={cancel}
        />
      ) : (
        <span>{data.label}</span>
      )}
      <Handle type="source" position={outSide} isConnectableEnd={false} title="引いてつなぐ" />
    </div>
  );
}

function RoutedEdgeView({ id, data, markerEnd, style }: EdgeProps<RoutedEdge>) {
  const { target, commit, cancel } = useContext(LabelEditingContext);
  if (!data) return null;
  const { path, label, anchor } = data;
  const isEditing = target?.kind === 'edge' && target.id === id;
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        {...(markerEnd ? { markerEnd } : {})}
        {...(style ? { style } : {})}
        {...(label !== '' && !isEditing ? { label, labelX: anchor.x, labelY: anchor.y } : {})}
      />
      {isEditing && (
        <EdgeLabelRenderer>
          <div
            className="edge-label-field"
            style={{ transform: `translate(-50%, -50%) translate(${anchor.x}px, ${anchor.y}px)` }}
          >
            <LabelField
              initialLabel={label}
              onCommit={(next) => commit({ kind: 'edge', id }, next)}
              onCancel={cancel}
            />
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const FIT_OPTIONS: FitViewOptions = {
  maxZoom: 1,
  padding: { top: '56px', x: '24px', bottom: '24px' },
};
const nodeTypes = { shape: ShapeNodeView };
const edgeTypes = { routed: RoutedEdgeView };

function toFlow(graph: FlowGraph, layout: GraphLayout) {
  const nodes = graph.nodes.flatMap((n): ShapeNode[] => {
    const box = layout.nodes.get(n.id);
    if (!box) return [];
    const { x, y, width, height } = box;
    const data = { label: n.label, shape: n.shape, direction: graph.direction };
    return [{ id: n.id, type: 'shape', position: { x, y }, width, height, data }];
  });
  const edges = graph.edges.flatMap((e): RoutedEdge[] => {
    const route = layout.edges.get(e.id);
    if (!route) return [];
    return [
      {
        id: e.id,
        type: 'routed',
        source: e.from,
        target: e.to,
        data: {
          path: routePath(route.points),
          label: e.label,
          anchor: route.labelCenter ?? middleOf(route.points),
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#555d70', width: 18, height: 18 },
        ...(e.kind === 'other' ? { style: { strokeDasharray: '4 4' } } : {}),
      },
    ];
  });
  return { nodes, edges };
}

type Props = {
  readonly graph: FlowGraph;
  readonly layout: GraphLayout;
  /** ラベルの編集を始めてよければ `true` を返す */
  readonly canEditLabel: (target: LabelTarget) => boolean;
  readonly onEditLabel: (target: LabelTarget, label: string) => void;
  /** 足したノードの ID を返す。足せなければ `null` */
  readonly onAdd: (shape: WritableShape) => string | null;
  readonly onConnect: (from: string, to: string) => void;
};

function Canvas({ graph, layout, canEditLabel, onEditLabel, onAdd, onConnect }: Props) {
  const { fitView } = useReactFlow();
  const flow = useMemo(() => toFlow(graph, layout), [graph, layout]);

  useEffect(() => {
    void fitView(FIT_OPTIONS);
  }, [layout, fitView]);

  const [target, setTarget] = useState<LabelTarget | null>(null);
  const editing = useMemo(
    () => ({
      target,
      commit: (edited: LabelTarget, label: string) => {
        setTarget(null);
        onEditLabel(edited, label);
      },
      cancel: () => setTarget(null),
    }),
    [target, onEditLabel],
  );

  const startEditing = (next: LabelTarget) => {
    if (canEditLabel(next)) setTarget(next);
  };

  return (
    <LabelEditingContext value={editing}>
      <ReactFlow
        nodes={flow.nodes}
        edges={flow.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesDraggable={false}
        connectionRadius={0}
        connectionLineType={ConnectionLineType.Straight}
        onConnect={({ source, target }) => onConnect(source, target)}
        deleteKeyCode={null}
        zoomOnDoubleClick={false}
        onNodeDoubleClick={(_event, { id }) => startEditing({ kind: 'node', id })}
        onEdgeDoubleClick={(_event, { id }) => startEditing({ kind: 'edge', id })}
        minZoom={0.05}
        fitView
        fitViewOptions={FIT_OPTIONS}
      >
        <Panel position="top-left" className="toolbar">
          {ADDABLE.map(([shape, name]) => (
            <button
              key={shape}
              type="button"
              aria-label={`${name}のノードを足す`}
              onClick={() => {
                const added = onAdd(shape);
                if (added !== null) setTarget({ kind: 'node', id: added });
              }}
            >
              + {name}
            </button>
          ))}
        </Panel>
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </LabelEditingContext>
  );
}

export function Diagram(props: Props) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
}
