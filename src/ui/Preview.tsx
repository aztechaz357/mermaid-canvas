import { useEffect, useRef, useState } from 'react';
import type { RenderedDiagram } from '../application/diagram-renderer.ts';
import { FORMATS, type ImageFormat } from '../application/image-file.ts';
import { text } from '../domain/text.ts';
import { useSay } from './language.ts';

type Props = {
  readonly diagram: RenderedDiagram;
  readonly onExport: (format: ImageFormat) => void;
  readonly onClose: () => void;
};

// @trace SPEC-EXPORT-004 SPEC-EXPORT-005 SPEC-EXPORT-006
export function Preview({ diagram, onExport, onClose }: Props) {
  const say = useSay();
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
        <h2 id="preview-title">{say(text('How Mermaid draws it', 'Mermaid での見え方'))}</h2>
        {FORMATS.map(([format, name]) => (
          <button
            key={format}
            type="button"
            aria-label={say(text(`Export Mermaid ${name}`, `Mermaid の ${name} を書き出す`))}
            onClick={() => onExport(format)}
          >
            ↓ {name}
          </button>
        ))}
        <button type="button" onClick={() => dialog.current?.close()}>
          {say(text('Close', '閉じる'))}
        </button>
      </header>
      {diagram.notes.map(say).map((note) => (
        <p key={note}>{note}</p>
      ))}
      <div className="preview-picture">
        {url && (
          <img
            src={url}
            alt={say(text('Diagram drawn by Mermaid', 'Mermaid で描いた図'))}
            width={diagram.width}
            height={diagram.height}
          />
        )}
      </div>
      <p>
        {say(
          text(
            'Drawn with Mermaid 13. It may look a little different where you paste it, depending on the version and theme.',
            'Mermaid 13 で描いています。貼り付け先の版や配色によって、少し違って見えます。',
          ),
        )}
      </p>
    </dialog>
  );
}
