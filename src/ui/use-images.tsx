import { type ReactNode, useState } from 'react';
import { type DiagramParser, hasErrors } from '../application/diagram-parser.ts';
import type { DiagramRenderer, RenderedDiagram } from '../application/diagram-renderer.ts';
import { type SvgImage, toSvg } from '../application/diagram-svg.ts';
import type { ImageFile, ImageFormat } from '../application/image-file.ts';
import type { LayoutEngine } from '../application/layout-engine.ts';
import { placeNodes, positionsOf } from '../application/placement.ts';
import { layoutDiagram } from '../application/sequence-layout.ts';
import type { SourceDocument } from '../application/source-document.ts';
import type { FlowGraph } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { copyImage } from './copy-image.ts';
import { imageData, toPng } from './image-data.ts';
import { measureGraph } from './measure.ts';
import { Preview } from './Preview.tsx';

type Options = {
  readonly parser: DiagramParser;
  readonly layoutEngine: LayoutEngine;
  readonly renderer: DiagramRenderer;
  readonly document: SourceDocument;
  /** 図のうち、画面に見えている所 */
  readonly visiblePart: (graph: FlowGraph) => FlowGraph;
  /** `null` を渡すと、出ている理由を消す */
  readonly setNotice: (notice: null) => void;
  /** 理由や結果を出す */
  readonly refuse: (reason: Text) => void;
  readonly onSave: (image: ImageFile) => void;
};

// @trace SPEC-EXPORT-001 SPEC-EXPORT-003 SPEC-EXPORT-007 SPEC-EXPORT-009 SPEC-VSC-009 SPEC-VSC-010
/** 図を画像にし、本物の Mermaid で確かめる。できた画像をどこに置くかによらない。 */
export function useImages(options: Options) {
  const { parser, layoutEngine, renderer, document, visiblePart, setNotice, refuse, onSave } =
    options;
  const [preview, setPreview] = useState<RenderedDiagram | null>(null);

  const save = async (
    image: SvgImage,
    format: ImageFormat,
    drawnBy: ImageFile['drawnBy'],
  ): Promise<void> => {
    try {
      onSave({ drawnBy, format, data: await imageData(image, format) });
    } catch {
      refuse(
        text(
          'Could not make the image. If the diagram is too large, export it as SVG',
          '画像を作れませんでした。図が大きすぎるときは、SVG で書き出してください',
        ),
      );
    }
  };
  /** 画像にできる今の本文。できなければ理由を出す。 */
  const drawable = () => {
    const source = document.getSource();
    const outcome = parser.parse(source);
    if (hasErrors(outcome))
      refuse(
        text(
          'Fix the errors in the code before drawing the diagram',
          '図を描くには、先に本文の誤りを直してください',
        ),
      );
    else if (outcome.graph.nodes.length === 0)
      refuse(
        text(
          'The diagram is empty, so there is nothing to export',
          '図に何もないので、書き出せません',
        ),
      );
    else {
      setNotice(null);
      return { source, graph: outcome.graph };
    }
    return null;
  };
  /** 見えている配置のままの図。できなければ理由を出す。 */
  const canvasImage = (): SvgImage | null => {
    const whole = drawable()?.graph;
    if (!whole) return null;
    const graph = visiblePart(whole);
    const sizes = measureGraph(graph);
    const layout = placeNodes(graph, layoutDiagram(layoutEngine, graph, sizes), positionsOf(graph));
    const { fontFamily } = getComputedStyle(window.document.body);
    return toSvg(graph, layout, {
      fontFamily,
      edgeLabels: sizes.edgeLabels,
      ...(sizes.entityWidths ? { entityWidths: sizes.entityWidths } : {}),
      ...(sizes.nodeTexts ? { nodeTexts: sizes.nodeTexts } : {}),
    });
  };
  const onExport = async (format: ImageFormat) => {
    const image = canvasImage();
    if (image) await save(image, format, 'canvas');
  };
  const onCopyImage = async () => {
    const image = canvasImage();
    if (!image) return;
    refuse((await copyImage(toPng(image))) ?? text('Copied the image', '画像をコピーしました'));
  };
  const onPreview = async () => {
    const source = drawable()?.source;
    if (source === undefined) return;
    try {
      setPreview(await renderer.render(source));
    } catch {
      refuse(
        text(
          'Mermaid could not draw this. Reopen the editor and try again',
          'Mermaid で描けませんでした。開き直してから、もう一度試してください',
        ),
      );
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
    actions: { onExport, onCopyImage, onPreview },
  };
}
