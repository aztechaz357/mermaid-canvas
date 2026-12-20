import { text } from '../domain/text.ts';
import { useSay } from './language.ts';

type Props = {
  readonly name: string | null;
  readonly isDirty: boolean;
  readonly onNew: () => void;
  readonly onOpen: () => void;
  readonly onSave: () => void;
  readonly onSaveAs: () => void;
};

export function FileBar({ name, isDirty, onNew, onOpen, onSave, onSaveAs }: Props) {
  const say = useSay();
  return (
    <div role="toolbar" aria-label={say(text('File', 'ファイル'))} className="toolbar file-bar">
      <button type="button" onClick={onNew}>
        {say(text('New', '新規'))}
      </button>
      <button type="button" onClick={onOpen} title="Ctrl+O">
        {say(text('Open', '開く'))}
      </button>
      <button type="button" onClick={onSave} title="Ctrl+S">
        {say(text('Save', '保存'))}
      </button>
      <button type="button" onClick={onSaveAs} title="Ctrl+Shift+S">
        {say(text('Save as', '別名で保存'))}
      </button>
      <span className="file-name" title={name ?? undefined}>
        {name ?? say(text('Untitled', '名前のない図'))}
      </span>
      {isDirty && <span className="unsaved">● {say(text('Unsaved', '未保存'))}</span>}
    </div>
  );
}
