import {
  Background,
  BaseEdge,
  Controls,
  type Edge,
  type EdgeProps,
  type FitViewOptions,
  Handle,
  MarkerType,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useContext, useEffect, useMemo, useState } from 'react';
import type { GraphLayout, Point } from '../application/layout-engine.ts';
import type { FlowGraph, NodeShape } from '../domain/graph.ts';
import { LabelField } from './LabelField.tsx';
import { LabelEditingContext } from './label-editing.ts';
import { routePath } from './route-path.ts';

type ShapeNode = Node<{ label: string; shape: NodeShape }, 'shape'>;
type RoutedEdge = Edge<{ path: string; labelCenter: Point | null }, 'routed'>;

function ShapeNodeView({ id, data }: NodeProps<ShapeNode>) {
  const { editingId, commit, cancel } = useContext(LabelEditingContext);
  return (
    <div className={`shape shape-${data.shape}`}>
      {data.shape === 'diamond' && (
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points="50,0 100,50 50,100 0,50" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <Handle type="target" position={Position.Top} isConnectable={false} />
      {editingId === id ? (
        <LabelField
          initialLabel={data.label}
          onCommit={(label) => commit(id, label)}
          onCancel={cancel}
        />
      ) : (
        <span>{data.label}</span>
      )}
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}

function RoutedEdgeView({ id, data, label, markerEnd, style }: EdgeProps<RoutedEdge>) {
  if (!data) return null;
  const center = data.labelCenter;
  return (
    <BaseEdge
      id={id}
      path={data.path}
      {...(markerEnd ? { markerEnd } : {})}
      {...(style ? { style } : {})}
      {...(center ? { label, labelX: center.x, labelY: center.y } : {})}
    />
  );
}

const FIT_OPTIONS: FitViewOptions = { maxZoom: 1, padding: '24px' };
const nodeTypes = { shape: ShapeNodeView };
const edgeTypes = { routed: RoutedEdgeView };

function toFlow(graph: FlowGraph, layout: GraphLayout) {
  const nodes = graph.nodes.flatMap((n): ShapeNode[] => {
    const box = layout.nodes.get(n.id);
    if (!box) return [];
    const { x, y, width, height } = box;
    const data = { label: n.label, shape: n.shape };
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
        label: e.label,
        data: { path: routePath(route.points), labelCenter: route.labelCenter },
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
  readonly canRename: (nodeId: string) => boolean;
  readonly onRename: (nodeId: string, label: string) => void;
};

function Canvas({ graph, layout, canRename, onRename }: Props) {
  const { fitView } = useReactFlow();
  const flow = useMemo(() => toFlow(graph, layout), [graph, layout]);

  useEffect(() => {
    void fitView(FIT_OPTIONS);
  }, [layout, fitView]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = useMemo(
    () => ({
      editingId,
      commit: (nodeId: string, label: string) => {
        setEditingId(null);
        onRename(nodeId, label);
      },
      cancel: () => setEditingId(null),
    }),
    [editingId, onRename],
  );

  return (
    <LabelEditingContext value={editing}>
      <ReactFlow
        nodes={flow.nodes}
        edges={flow.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        deleteKeyCode={null}
        zoomOnDoubleClick={false}
        onNodeDoubleClick={(_event, { id }) => {
          if (canRename(id)) setEditingId(id);
        }}
        minZoom={0.05}
        fitView
        fitViewOptions={FIT_OPTIONS}
      >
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
