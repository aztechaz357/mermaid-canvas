import type { ReactNode } from 'react';
import type { ArrowKind } from '../domain/arrow-kind.ts';
import type { BracketShape } from '../domain/label.ts';
import type { Text } from '../domain/text.ts';
import { useSay } from './language.ts';

const PICTURE = { width: 22, height: 16 };

/** ノードの形の見本 */
export function ShapePicture({ shape }: { readonly shape: BracketShape }) {
  const box = { x: 1, y: 2, width: 20, height: 12 };
  return (
    <svg className="picture" aria-hidden="true" {...PICTURE}>
      {shape === 'diamond' ? (
        <path d="M11 1L21 8L11 15L1 8Z" />
      ) : shape === 'circle' ? (
        <circle cx={11} cy={8} r={7} />
      ) : shape === 'cylinder' ? (
        <path d="M3 4A8 2.5 0 0 1 19 4V12A8 2.5 0 0 1 3 12ZM3 4A8 2.5 0 0 0 19 4" />
      ) : (
        <rect {...box} rx={shape === 'rounded' ? 5 : 0} />
      )}
    </svg>
  );
}

/** 矢印の種類の見本 */
export function ArrowPicture({ kind }: { readonly kind: ArrowKind }) {
  return (
    <svg className="picture" aria-hidden="true" {...PICTURE}>
      <path
        d={kind === 'line' ? 'M1 8H21' : 'M1 8H18'}
        strokeDasharray={kind === 'dotted' ? '3 2' : undefined}
        strokeWidth={kind === 'thick' ? 3.5 : undefined}
      />
      {kind !== 'line' && <path d="M14 3L20 8L14 13" />}
    </svg>
  );
}

// @trace SPEC-VIEW-034
/** 見本の絵を並べて、1 つを選ぶ欄。`other` は、今の種類が選択肢にないときの名前。 */
export function PickSet<T extends string>({
  name,
  value,
  options,
  other,
  picture,
  onChange,
}: {
  readonly name: Text;
  readonly value: string;
  readonly options: readonly (readonly [T, Text, ...unknown[]])[];
  readonly other: Text | undefined;
  readonly picture: (value: T) => ReactNode;
  readonly onChange: (value: T) => void;
}) {
  const say = useSay();
  return (
    // biome-ignore lint/a11y/useSemanticElements: fieldset は、横に並べると見出しの位置がそろわない
    <div role="group" aria-label={say(name)} className="button-set">
      <span>{say(name)}</span>
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          className="pick"
          aria-label={say(label)}
          aria-pressed={v === value}
          onClick={() => v !== value && onChange(v)}
        >
          {picture(v)}
        </button>
      ))}
      {other && <span className="pick-other">{say(other)}</span>}
    </div>
  );
}
