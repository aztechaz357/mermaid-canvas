import { type ReactNode, useState } from 'react';
import { type DiagramParser, hasErrors } from '../application/diagram-parser.ts';
import type { DiagramRenderer, RenderedDiagram } from '../application/diagram-renderer.ts';
import { type SvgImage, toSvg } from '../application/diagram-svg.ts';
import type { ImageFile, ImageFormat } from '../application/image-file.ts';
import type { LayoutEngine } from '../application/layout-engine.ts';
import { placeNodes, positionsOf } from '../application/placement.ts';
import { layoutDiagram } from '../application/sequence-layout.ts';
import type { SourceDocument } from '../application/source-document.ts';
import { imageData } from './image-data.ts';
import { measureGraph } from './measure.ts';
import { Preview } from './Preview.tsx';

type Options = {
  readonly parser: DiagramParser;
  readonly layoutEngine: LayoutEngine;
  readonly renderer: DiagramRenderer;
  readonly document: SourceDocument;
  /** `null` を渡すと、出ている理由を消す */
  readonly setNotice: (notice: null) => void;
  readonly refuse: (reason: string) => void;
  readonly onSave: (image: ImageFile) => void;
};

// @trace SPEC-EXPORT-001 SPEC-EXPORT-003 SPEC-EXPORT-007 SPEC-VSC-009 SPEC-VSC-010
/** 図を画像にし、本物の Mermaid で確かめる。できた画像をどこに置くかによらない。 */
export function useImages(options: Options) {
  const { parser, layoutEngine, renderer, document, setNotice, refuse, onSave } = options;
  const [preview, setPreview] = useState<RenderedDiagram | null>(null);

  const save = async (
    image: SvgImage,
    format: ImageFormat,
    drawnBy: ImageFile['drawnBy'],
  ): Promise<void> => {
    try {
      onSave({ drawnBy, format, data: await imageData(image, format) });
    } catch {
      refuse('画像を作れませんでした。図が大きすぎるときは、SVG で書き出してください');
    }
  };
  /** 画像にできる今の本文。できなければ理由を出す。 */
  const drawable = () => {
    const text = document.getSource();
    const outcome = parser.parse(text);
    if (hasErrors(outcome)) refuse('図を描くには、先に本文の誤りを直してください');
    else if (outcome.graph.nodes.length === 0) refuse('図に何もないので、書き出せません');
    else {
      setNotice(null);
      return { text, graph: outcome.graph };
    }
    return null;
  };
  const onExport = async (format: ImageFormat) => {
    const graph = drawable()?.graph;
    if (!graph) return;
    const sizes = measureGraph(graph);
    const layout = placeNodes(graph, layoutDiagram(layoutEngine, graph, sizes), positionsOf(graph));
    const { fontFamily } = getComputedStyle(window.document.body);
    await save(
      toSvg(graph, layout, { fontFamily, edgeLabels: sizes.edgeLabels }),
      format,
      'canvas',
    );
  };
  const onPreview = async () => {
    const text = drawable()?.text;
    if (text === undefined) return;
    try {
      setPreview(await renderer.render(text));
    } catch {
      refuse('Mermaid で描けませんでした。開き直してから、もう一度試してください');
    }
  };
  const dialog: ReactNode = preview && (
    <Preview
      diagram={preview}
      onExport={(format) => save(preview, format, 'mermaid')}
      onClose={() => setPreview(null)}
    />
  );
  return {
    /** 確かめる画面。開いていなければ何も出さない */
    preview: dialog,
    /** `Diagram` にそのまま渡すもの */
    actions: { onExport, onPreview },
  };
}
