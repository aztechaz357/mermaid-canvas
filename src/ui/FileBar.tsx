type Props = {
  readonly name: string | null;
  readonly isDirty: boolean;
  readonly onNew: () => void;
  readonly onOpen: () => void;
  readonly onSave: () => void;
  readonly onSaveAs: () => void;
};

export function FileBar({ name, isDirty, onNew, onOpen, onSave, onSaveAs }: Props) {
  return (
    <div role="toolbar" aria-label="ファイル" className="toolbar file-bar">
      <button type="button" onClick={onNew}>
        新規
      </button>
      <button type="button" onClick={onOpen} title="Ctrl+O">
        開く
      </button>
      <button type="button" onClick={onSave} title="Ctrl+S">
        保存
      </button>
      <button type="button" onClick={onSaveAs} title="Ctrl+Shift+S">
        別名で保存
      </button>
      <span className="file-name" title={name ?? undefined}>
        {name ?? '名前のない図'}
      </span>
      {isDirty && <span className="unsaved">● 未保存</span>}
    </div>
  );
}
