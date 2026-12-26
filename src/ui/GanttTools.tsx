import type { TaskState } from '../domain/gantt-edit.ts';
import { TASK_STATES } from '../domain/gantt-edit.ts';
import type { GanttTask } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { useSay } from './language.ts';

const NAMES: Readonly<Record<TaskState, Text>> = {
  done: text('Done', '完了'),
  active: text('Active', '進行中'),
  crit: text('Critical', '重要'),
};

// @trace SPEC-GANTT-010
/** 選んだタスクの状態。押すたびに、その状態だけを付け外しする。 */
export function GanttTools({
  task,
  onSetState,
}: {
  readonly task: GanttTask;
  readonly onSetState: (nodeId: string, state: TaskState, on: boolean) => void;
}) {
  const say = useSay();
  return (
    <div className="button-set">
      {say(text('State', '状態'))}
      {TASK_STATES.map((state) => {
        const isOn = task.tags.includes(state);
        return (
          <button
            type="button"
            key={state}
            aria-pressed={isOn}
            data-tip={say(text('Turn this state on or off', 'この状態を付け外しする'))}
            onClick={() => onSetState(task.id, state, !isOn)}
          >
            {say(NAMES[state])}
          </button>
        );
      })}
    </div>
  );
}
