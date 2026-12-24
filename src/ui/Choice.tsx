import type { Text } from '../domain/text.ts';
import { useSay } from './language.ts';

/** 選んだ要素の種類を選ぶ欄。`other` は、今の種類が選択肢にないときの名前。 */
export function Choice<T extends string>({
  name,
  value,
  options,
  other,
  onChange,
}: {
  readonly name: Text;
  readonly value: string;
  readonly options: readonly (readonly [T, Text, ...unknown[]])[];
  readonly other: Text | undefined;
  readonly onChange: (value: T) => void;
}) {
  const say = useSay();
  return (
    <label className="choice">
      {say(name)}
      <select
        value={value}
        onChange={({ target }) => {
          const next = options.find(([v]) => v === target.value)?.[0];
          if (next !== undefined) onChange(next);
        }}
      >
        {other && (
          <option value={value} disabled>
            {say(other)}
          </option>
        )}
        {options.map(([v, label]) => (
          <option key={v} value={v}>
            {say(label)}
          </option>
        ))}
      </select>
    </label>
  );
}
