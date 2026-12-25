import { Panel, useReactFlow, useViewportStore } from '@xyflow/react';
import { memo, type PointerEvent, useState } from 'react';
import type { Box } from '../application/layout-engine.ts';
import { minimapArea, minimapPoint, seenArea } from '../application/minimap.ts';
import type { Paint } from '../domain/graph.ts';
import { text } from '../domain/text.ts';
import { useSay } from './language.ts';

export type MinimapItem = Box & {
  readonly id: string;
  readonly look: 'frame' | 'node' | 'round' | 'diamond' | 'note';
  readonly paint: Paint | undefined;
};
export type MinimapContent = {
  /** 図のすべてを含む範囲。描かないものの大きさも入れる */
  readonly boxes: readonly Box[];
  /** 後ろのものから並ぶ */
  readonly items: readonly MinimapItem[];
  readonly lines: readonly { readonly id: string; readonly path: string }[];
};

/** 画面での大きさ。app.css と同じ */
const SIZE = { width: 200, height: 140 };

/** 図の中身。表示範囲が動いても、描き直さない */
const Contents = memo(function Contents({ content }: { content: MinimapContent }) {
  const draw = ({ id, look, paint, x, y, width, height }: MinimapItem) => {
    const props = {
      'data-id': id,
      className: `minimap-${look}`,
      style: { fill: paint?.fill, stroke: paint?.stroke },
    };
    if (look !== 'diamond') {
      const round = look === 'round' ? { rx: width / 2, ry: height / 2 } : {};
      return <rect key={id} {...props} {...{ x, y, width, height }} {...round} />;
    }
    const [cx, cy] = [x + width / 2, y + height / 2];
    const points = `${cx},${y} ${x + width},${cy} ${cx},${y + height} ${x},${cy}`;
    return <polygon key={id} {...props} points={points} />;
  };
  return (
    <>
      {content.items.filter((i) => i.look === 'frame').map(draw)}
      {content.lines.map(({ id, path }) => (
        <path key={id} className="minimap-edge" d={path} />
      ))}
      {content.items.filter((i) => i.look !== 'frame').map(draw)}
    </>
  );
});

// @trace SPEC-VIEW-028 SPEC-VIEW-029 SPEC-VIEW-030
/** 図の全体と、今見えている範囲。押すか引くと、そこを図の中央に出す。 */
export function Minimap({ content }: { content: MinimapContent }) {
  const say = useSay();
  const { setCenter, getZoom } = useReactFlow();
  const transform = useViewportStore((s) => s.transform);
  const width = useViewportStore((s) => s.width);
  const height = useViewportStore((s) => s.height);
  const seen = seenArea(transform, { width, height });
  /** 引いている間の範囲。動かすたびに縮尺が変わると、ポインターの下の場所がずれていく */
  const [held, setHeld] = useState<Box | null>(null);
  const area = held ?? minimapArea(content.boxes, seen, SIZE);

  const goTo = (event: PointerEvent<SVGSVGElement>) => {
    const map = event.currentTarget.getBoundingClientRect();
    const { x, y } = minimapPoint({ x: event.clientX, y: event.clientY }, map, area);
    void setCenter(x, y, { zoom: getZoom() });
  };
  const release = () => setHeld(null);
  const outer = `M${area.x},${area.y}h${area.width}v${area.height}h${-area.width}z`;
  const inner = `M${seen.x},${seen.y}h${seen.width}v${seen.height}h${-seen.width}z`;

  return (
    <Panel position="bottom-right" className="minimap">
      <svg
        role="img"
        aria-label={say(text('Minimap', 'ミニマップ'))}
        viewBox={`${area.x} ${area.y} ${area.width} ${area.height}`}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          setHeld(area);
          goTo(event);
        }}
        onPointerMove={(event) => held && goTo(event)}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        <Contents content={content} />
        <path className="minimap-shade" fillRule="evenodd" d={outer + inner} />
        <rect className="minimap-seen" {...seen} />
      </svg>
    </Panel>
  );
}
