import { useContext } from 'react';
import { CLASS_PADDING } from '../application/class-box.ts';
import { boxColors } from '../application/frame-shape.ts';
import { requirementRows } from '../application/requirement-box.ts';
import { LINE_HEIGHT } from '../application/text-lines.ts';
import type { Paint, RequirementBox } from '../domain/graph.ts';
import { LabelField } from './LabelField.tsx';
import { FIELD_OF, LabelEditingContext, type LabelTarget } from './label-editing.ts';

type Props = {
  readonly id: string;
  readonly label: string;
  readonly box: RequirementBox;
  readonly width: number;
  readonly paint: Paint | undefined;
};

// @trace SPEC-REQUIREMENT-001 SPEC-REQUIREMENT-004
/** 要求か要素の箱の中身。文字で書く項目の行は、ダブルクリックで書き換える */
export function RequirementRows({ id, label, box, width, paint }: Props) {
  const { target, commit, cancel, edit } = useContext(LabelEditingContext);
  const { rows, dividers, height } = requirementRows({ label }, box);
  const active = target?.id === id ? target : null;
  const editing = active && FIELD_OF[active.kind];
  const kindOf = (field: string | undefined) =>
    Object.entries(FIELD_OF).find(([, f]) => f === field)?.[0] as LabelTarget['kind'] | undefined;
  const row = editing && rows.find((r) => r.field === editing);
  return (
    <>
      <svg className="class-rows" role="img" aria-label={label}>
        {dividers.map((y) => (
          <line key={y} x1={0} x2={width} y1={y} y2={y} stroke={boxColors(paint).stroke} />
        ))}
        {rows.map(({ text, y, align, look, field }) => {
          const shown = (
            <text
              className={look}
              style={{ fill: paint?.color }}
              x={align === 'middle' ? width / 2 : CLASS_PADDING}
              y={y + 14 * 0.35}
              textAnchor={align}
            >
              {text}
            </text>
          );
          const kind = kindOf(field);
          if (!kind) return <g key={y}>{shown}</g>;
          return (
            // biome-ignore lint/a11y/useSemanticElements: SVG の中には button を置けない
            <g
              key={y}
              className="class-annotation"
              role="button"
              tabIndex={-1}
              aria-label={text}
              onKeyDown={() => {}}
              onDoubleClick={(event) => {
                event.stopPropagation();
                edit?.({ kind, id });
              }}
            >
              <rect
                className="member-hit"
                x={2}
                y={y - LINE_HEIGHT / 2}
                width={Math.max(0, width - 4)}
                height={LINE_HEIGHT}
              />
              {shown}
            </g>
          );
        })}
      </svg>
      {active && editing && (
        <div
          className="member-field"
          style={{ top: (row ? row.y - LINE_HEIGHT / 2 : height - CLASS_PADDING) - 4 }}
        >
          <LabelField
            initialLabel={box.fields[editing] ?? ''}
            onCommit={(value) => commit(active, value)}
            onCancel={cancel}
          />
        </div>
      )}
    </>
  );
}
