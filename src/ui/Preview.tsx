import { useEffect, useRef, useState } from 'react';
import type { RenderedDiagram } from '../application/diagram-renderer.ts';
import type { ImageFormat } from '../application/image-file.ts';

type Props = {
  readonly diagram: RenderedDiagram;
  readonly onExport: (format: ImageFormat) => void;
  readonly onClose: () => void;
};

// @trace SPEC-EXPORT-004 SPEC-EXPORT-005 SPEC-EXPORT-006
export function Preview({ diagram, onExport, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState<string>();

  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => {
    // 画像として出すので、本文に何が書かれていても、このページには影響しない
    const created = URL.createObjectURL(new Blob([diagram.svg], { type: 'image/svg+xml' }));
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [diagram]);

  return (
    <dialog ref={dialog} className="preview" aria-labelledby="preview-title" onClose={onClose}>
      <header className="toolbar">
        <h2 id="preview-title">Mermaid での見え方</h2>
        {(['svg', 'png'] as const).map((format) => (
          <button
            key={format}
            type="button"
            aria-label={`Mermaid の ${format.toUpperCase()} を書き出す`}
            onClick={() => onExport(format)}
          >
            ↓ {format.toUpperCase()}
          </button>
        ))}
        <button type="button" onClick={() => dialog.current?.close()}>
          閉じる
        </button>
      </header>
      {diagram.notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
      <div className="preview-picture">
        {url && (
          <img src={url} alt="Mermaid で描いた図" width={diagram.width} height={diagram.height} />
        )}
      </div>
      <p>Mermaid 13 で描いています。貼り付け先の版や配色によって、少し違って見えます。</p>
    </dialog>
  );
}
