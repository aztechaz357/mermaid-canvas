import type { DiagramRenderer } from '../application/diagram-renderer.ts';
import { text } from '../domain/text.ts';

/** 描画の部品は大きいので、はじめて使うときに読み込む。 */
async function load() {
  const [
    { createBase },
    { flowchart },
    { sequence },
    { state },
    { classDiagram },
    { er },
    { mindmap },
    { gantt },
    { block },
    { timeline },
    { journey },
    { c4 },
    { usecase },
    { requirement },
  ] = await Promise.all([
    import('@mermaid-js/mermaid-base/internal'),
    import('@mermaid-js/diagram-flowchart'),
    import('@mermaid-js/diagram-sequence'),
    import('@mermaid-js/diagram-state'),
    import('@mermaid-js/diagram-class'),
    import('@mermaid-js/diagram-er'),
    import('@mermaid-js/diagram-mindmap'),
    import('@mermaid-js/diagram-gantt'),
    import('@mermaid-js/diagram-block'),
    import('@mermaid-js/diagram-timeline'),
    import('@mermaid-js/diagram-journey'),
    import('@mermaid-js/diagram-c4'),
    import('@mermaid-js/diagram-usecase'),
    import('@mermaid-js/diagram-requirement'),
  ]);
  // 公開の `createMermaid` では、レーンを帯として描く部品を渡せない。`mermaid` と同じ組み立て方をする
  const mermaid = createBase(undefined, {
    // 配置の計算ではなく描く部品なので、型は合わない
    flowchartLanes: () => import('@mermaid-js/diagram-flowchart/lanes') as Promise<never>,
  });
  await mermaid.registerPlugins([
    flowchart,
    sequence,
    state,
    classDiagram,
    er,
    mindmap,
    gantt,
    block,
    timeline,
    journey,
    c4,
    usecase,
    requirement,
  ]);
  return mermaid;
}

let loading: ReturnType<typeof load> | null = null;

function getMermaid() {
  // 読み込みに失敗したら、次はやり直す
  loading ??= load().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

// @trace SPEC-EXPORT-004 SPEC-EXPORT-006 SPEC-STATE-008 SPEC-SEQ-008 SPEC-CLASS-008 SPEC-ER-008 SPEC-MIND-008 SPEC-GANTT-008 SPEC-BLOCK-008 SPEC-JOURNEY-008 SPEC-TIMELINE-008 SPEC-C4-008 SPEC-USECASE-008 SPEC-SWIMLANE-008 SPEC-REQUIREMENT-008
export const mermaidRenderer: DiagramRenderer = {
  async render(source) {
    const mermaid = await getMermaid();
    const { svg, width, height, warnings } = await mermaid.render('mermaid-diagram', source);
    return {
      // 幅が 100% のままだと、単独で開いたり画像にしたりするときの大きさが決まらない
      svg: svg.replace(' width="100%"', ` width="${width}" height="${height}"`),
      width,
      height,
      notes: warnings
        // 中の枠がレーンにならないのは、書いたとおりの表示
        .filter(({ code }) => code !== 'SWIMLANE_NESTED_LANE')
        .map(({ code, message }) =>
          code === 'LAYOUT_PIN_IGNORED'
            ? text(
                'Nodes you moved are placed automatically here',
                '動かした位置は反映されず、自動配置になります',
              )
            : code === 'SWIMLANE_SHARED_NODE'
              ? text(
                  'A node is written in two or more lanes, so it is shown in the first one',
                  '2 つ以上のレーンに書かれたノードがあり、先に書いたレーンに出ています',
                )
              : message,
        ),
    };
  },
};
