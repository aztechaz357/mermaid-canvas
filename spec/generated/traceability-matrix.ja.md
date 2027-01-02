<!-- spec/usdm/*.yaml と、コードの印から `just trace` で生成する。直接編集しない。 -->

# トレーサビリティマトリクス — Canvext for Mermaid

[English](traceability-matrix.md) | **日本語**

要求から仕様、実装、テストまでのつながりを示す。抜けや食い違いがあると CI が失敗する。

- つながりの原本: `spec/usdm/*.yaml` と、コードの `// @trace`（実装）・`// @verifies`（検証）の印
- 関連文書: [要求仕様書（USDM）](requirements-spec.ja.md)、[テスト仕様書](test-spec.ja.md)

## 1. 網羅の状況

| 対象 | 件数 | つながりあり |
|---|---|---|
| 実装済みの仕様 → テスト | 312 | 312 |
| 実装済みの仕様 → 実装（制約を除く） | 305 | 305 |
| テスト → 仕様 | 639 | 639 |
| 計画中の仕様 | 0 | — |

## 2. 要求 → 仕様 → 実装 → テスト

### VIEW — 図の表示

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-001"></a>**[SPEC-VIEW-001](specification.ja.md#spec-view-001)** ブラウザ版は、残っている下書きがなければ、例の本文とその図を表示する | [App](../../src/ui/App.tsx) | [ST-VIEW-01](test-spec.ja.md#st-view-01) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-002"></a>**[SPEC-VIEW-002](specification.ja.md#spec-view-002)** 本文から、ノードと矢印と、それぞれの本文中の位置を読み取る | [mermaidParser](../../src/adapters/mermaid-parser.ts) | [IT-PARSE](test-spec.ja.md#it-parse) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-003"></a>**[SPEC-VIEW-003](specification.ja.md#spec-view-003)** ラベルは、Mermaid が図に出す文字として読む（文字参照と改行を含む） | [mermaidParser](../../src/adapters/mermaid-parser.ts) | [IT-PARSE](test-spec.ja.md#it-parse) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-004"></a>**[SPEC-VIEW-004](specification.ja.md#spec-view-004)** 入力が `update_delay`（150 ミリ秒）の間止まったら、図を作り直す | [useDiagram](../../src/ui/use-diagram.ts) | [ST-VIEW-02](test-spec.ja.md#st-view-02) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-005"></a>**[SPEC-VIEW-005](specification.ja.md#spec-view-005)** 日本語入力の変換中は図を変えず、確定した後に変える | [CodeEditor](../../src/ui/CodeEditor.tsx) | [ST-VIEW-08](test-spec.ja.md#st-view-08) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-006"></a>**[SPEC-VIEW-006](specification.ja.md#spec-view-006)** 本文で指定した向き（TB・TD・BT・LR・RL）に並べる | [mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[mermaidParser](../../src/adapters/mermaid-parser.ts) | [IT-LAYOUT](test-spec.ja.md#it-layout)<br>[IT-PARSE](test-spec.ja.md#it-parse)<br>[IT-SAME](test-spec.ja.md#it-same)<br>[ST-VIEW-03](test-spec.ja.md#st-view-03) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-007"></a>**[SPEC-VIEW-007](specification.ja.md#spec-view-007)** ノードを、重ならないように自動で配置する | [mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[edgeInset](../../src/application/geometry.ts) | [IT-LAYOUT](test-spec.ja.md#it-layout) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-015"></a>**[SPEC-VIEW-015](specification.ja.md#spec-view-015)** 四角・角丸・ひし形・丸・円柱を、それぞれの形で描く。文字ははみ出さない | [cylinderPath](../../src/application/geometry.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-EXPORT-07](test-spec.ja.md#st-export-07)<br>[ST-VIEW-10](test-spec.ja.md#st-view-10) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-016"></a>**[SPEC-VIEW-016](specification.ja.md#spec-view-016)** サブグラフと入れ子の状態を、題の付いた枠で描く。ノード・枠・矢印は、Mermaid の標準の配置で並べる | [mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[frameRects](../../src/application/frame-shape.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-FRAME](test-spec.ja.md#it-frame)<br>[IT-SAME](test-spec.ja.md#it-same)<br>[IT-SUBGRAPH](test-spec.ja.md#it-subgraph)<br>[ST-FRAME-01](test-spec.ja.md#st-frame-01) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-017"></a>**[SPEC-VIEW-017](specification.ja.md#spec-view-017)** ノードを動かしたら、それを囲む枠を中身に合わせる | [wrap](../../src/application/placement.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-FRAME-01](test-spec.ja.md#st-frame-01)<br>[UT-FRAME](test-spec.ja.md#ut-frame) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-008"></a>**[SPEC-VIEW-008](specification.ja.md#spec-view-008)** 矢印は角の丸い線で描き、文字は線の途中に置く | [routePath](../../src/application/route-path.ts)<br>[middleOf](../../src/application/route-path.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [UT-MIDDLE](test-spec.ja.md#ut-middle)<br>[UT-PATH](test-spec.ja.md#ut-path) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-009"></a>**[SPEC-VIEW-009](specification.ja.md#spec-view-009)** ノードや矢印が増減したら、図の全体が見えるように収め直す。ボタンで収めるときも、等倍より大きくせず、上の欄に重ねない | [Diagram](../../src/ui/Diagram.tsx) | [ST-BAR-10](test-spec.ja.md#st-bar-10)<br>[ST-VIEW-06](test-spec.ja.md#st-view-06) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-010"></a>**[SPEC-VIEW-010](specification.ja.md#spec-view-010)** OS の配色が暗くても、図の背景を白くする | — | [ST-VIEW-09](test-spec.ja.md#st-view-09) | ✅ |
| [REQ-VIEW-03](requirements-spec.ja.md#view) | <a id="spec-view-011"></a>**[SPEC-VIEW-011](specification.ja.md#spec-view-011)** 誤りがある間は、直近の正しい図を薄く表示する | [nextView](../../src/application/diagram-view.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [ST-VIEW-04](test-spec.ja.md#st-view-04)<br>[ST-VSCODE-02](test-spec.ja.md#st-vscode-02)<br>[UT-VIEW](test-spec.ja.md#ut-view) | ✅ |
| [REQ-VIEW-03](requirements-spec.ja.md#view) | <a id="spec-view-012"></a>**[SPEC-VIEW-012](specification.ja.md#spec-view-012)** 誤りの場所と理由を、画面の下に出す。ブラウザ版では本文に波線も引く | [mermaidParser](../../src/adapters/mermaid-parser.ts)<br>[CodeEditor](../../src/ui/CodeEditor.tsx)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-PARSE](test-spec.ja.md#it-parse)<br>[ST-VIEW-04](test-spec.ja.md#st-view-04) | ✅ |
| [REQ-VIEW-03](requirements-spec.ja.md#view) | <a id="spec-view-013"></a>**[SPEC-VIEW-013](specification.ja.md#spec-view-013)** まだ正確に表示できない要素（ほかの形や線）があれば、知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [ST-VIEW-05](test-spec.ja.md#st-view-05)<br>[UT-NOTE](test-spec.ja.md#ut-note) | ✅ |
| [REQ-VIEW-03](requirements-spec.ja.md#view) | <a id="spec-view-014"></a>**[SPEC-VIEW-014](specification.ja.md#spec-view-014)** 表示と操作の間に、画面の内部の警告や例外を出さない | — | [ST-MOVE-10](test-spec.ja.md#st-move-10)<br>[ST-VIEW-07](test-spec.ja.md#st-view-07) | ✅ |
| [REQ-VIEW-04](requirements-spec.ja.md#view) | <a id="spec-view-018"></a>**[SPEC-VIEW-018](specification.ja.md#spec-view-018)** 入れた文字を含むノードと矢印を、ノードを先に、それぞれ本文の順で見つける。大文字と小文字、全角と半角、改行の違いは区別しない | [findText](../../src/application/find-text.ts)<br>[centers](../../src/ui/Diagram.tsx) | [ST-FIND-01](test-spec.ja.md#st-find-01)<br>[ST-FIND-04](test-spec.ja.md#st-find-04)<br>[ST-VSCODE-33](test-spec.ja.md#st-vscode-33)<br>[UT-FIND](test-spec.ja.md#ut-find) | ✅ |
| [REQ-VIEW-04](requirements-spec.ja.md#view) | <a id="spec-view-019"></a>**[SPEC-VIEW-019](specification.ja.md#spec-view-019)** 見つけたものをすべて強調し、件数と今の番号を出す。「次へ」「前へ」で、読める大きさにして中央に出し、端まで行くと反対の端へ回る。なければ知らせる | [centers](../../src/ui/Diagram.tsx)<br>[FindBar](../../src/ui/FindBar.tsx) | [ST-FIND-01](test-spec.ja.md#st-find-01)<br>[ST-FIND-02](test-spec.ja.md#st-find-02)<br>[ST-FIND-04](test-spec.ja.md#st-find-04)<br>[ST-VSCODE-33](test-spec.ja.md#st-vscode-33) | ✅ |
| [REQ-VIEW-04](requirements-spec.ja.md#view) | <a id="spec-view-020"></a>**[SPEC-VIEW-020](specification.ja.md#spec-view-020)** 検索を閉じると、強調が消える。検索では、本文・選択・元に戻す履歴を変えない | [centers](../../src/ui/Diagram.tsx)<br>[FindBar](../../src/ui/FindBar.tsx) | [ST-FIND-02](test-spec.ja.md#st-find-02)<br>[ST-FIND-03](test-spec.ja.md#st-find-03)<br>[ST-VSCODE-33](test-spec.ja.md#st-vscode-33) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-021"></a>**[SPEC-VIEW-021](specification.ja.md#spec-view-021)** ノード・矢印・枠・メモ・属性や操作を選ぶと、それを書いた所を強調し、見える所まで動かす。ノードが何か所にも書いてあれば、中身や名前を書いた所、なければはじめに現れた所にする。いくつも選ぶと、すべて強調し、最後に選んだ所まで動かす。選択を外すと消す | [codeRanges](../../src/application/code-ranges.ts)<br>[CodeEditor](../../src/ui/CodeEditor.tsx)<br>[](../../src/ui/use-diagram.ts) | [ST-HIGHLIGHT-01](test-spec.ja.md#st-highlight-01)<br>[ST-HIGHLIGHT-03](test-spec.ja.md#st-highlight-03)<br>[ST-VSCODE-34](test-spec.ja.md#st-vscode-34)<br>[UT-CODERANGE](test-spec.ja.md#ut-coderange) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-022"></a>**[SPEC-VIEW-022](specification.ja.md#spec-view-022)** コードの強調は、図の選択と同じ色にする。明るいテーマでも暗いテーマでも同じ | [codeRanges](../../src/application/code-ranges.ts)<br>[codeHighlighter](../../src/vscode/highlight.ts) | [ST-CURSOR-01](test-spec.ja.md#st-cursor-01)<br>[ST-HIGHLIGHT-01](test-spec.ja.md#st-highlight-01)<br>[ST-VSCODE-34](test-spec.ja.md#st-vscode-34)<br>[ST-VSCODE-36](test-spec.ja.md#st-vscode-36)<br>[UT-CODERANGE](test-spec.ja.md#ut-coderange) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-023"></a>**[SPEC-VIEW-023](specification.ja.md#spec-view-023)** 選んでも、本文・カーソル・元に戻す履歴は変えない。本文を変えると、強調も一緒に動く。本文に誤りがある間に選んだものは、場所がずれているかもしれないので強調しない | [rangesFor](../../src/application/source-document.ts)<br>[CodeEditor](../../src/ui/CodeEditor.tsx)<br>[](../../src/ui/use-diagram.ts) | [ST-HIGHLIGHT-02](test-spec.ja.md#st-highlight-02)<br>[ST-HIGHLIGHT-03](test-spec.ja.md#st-highlight-03)<br>[ST-VSCODE-34](test-spec.ja.md#st-vscode-34) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-024"></a>**[SPEC-VIEW-024](specification.ja.md#spec-view-024)** コードのカーソルの所にある要素を図で示し、その記述も強調する。どちらも、選んだものと同じ色にする。1 行にいくつもあれば、カーソルのある所か、いちばん近いものにする。コメント・空行・要素のない行では、何も示さない。要素が画面の外にあれば、大きさは変えずに、見える所まで図を動かす | [targetsAt](../../src/application/code-target.ts)<br>[](../../src/ui/Diagram.tsx)<br>[](../../src/ui/use-diagram.ts) | [ST-CURSOR-01](test-spec.ja.md#st-cursor-01)<br>[ST-CURSOR-03](test-spec.ja.md#st-cursor-03)<br>[ST-CURSOR-04](test-spec.ja.md#st-cursor-04)<br>[ST-VSCODE-37](test-spec.ja.md#st-vscode-37)<br>[UT-CODETARGET](test-spec.ja.md#ut-codetarget) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-025"></a>**[SPEC-VIEW-025](specification.ja.md#spec-view-025)** コードと図の、後から操作したほうに合わせる。コードでカーソルを動かすか打つと、図の選択を外す。図で選ぶか、何もない所を押すと、カーソルの所の印を消す。本文に誤りがある間は、何も示さない | [](../../src/ui/Diagram.tsx)<br>[](../../src/ui/use-diagram.ts) | [ST-CURSOR-02](test-spec.ja.md#st-cursor-02)<br>[ST-CURSOR-03](test-spec.ja.md#st-cursor-03)<br>[ST-VSCODE-37](test-spec.ja.md#st-vscode-37)<br>[ST-VSCODE-40](test-spec.ja.md#st-vscode-40) | ✅ |
| [REQ-VIEW-06](requirements-spec.ja.md#view) | <a id="spec-view-026"></a>**[SPEC-VIEW-026](specification.ja.md#spec-view-026)** 色の書き方がある図では、どの図でも、ノードと枠の塗り・線・文字の色を、classDef・class・:::・style（C4 では UpdateElementStyle）から読み、SVG と PNG にも出す。優先順位は Mermaid と同じで、classDef default、付けた順のクラス、style の順に強い。塗りだけを指定し、標準の文字が読みにくくなるときは、文字を黒か白にする。選んだことは色を付けても分かり、色を出すために本文を変えない | [paintReader](../../src/adapters/node-paint.ts)<br>[isExpectedEdit](../../src/application/edit-check.ts) | [IT-COLOR](test-spec.ja.md#it-color)<br>[IT-COLORKEEP](test-spec.ja.md#it-colorkeep)<br>[IT-COLORKINDINK](test-spec.ja.md#it-colorkindink)<br>[IT-COLORKINDS](test-spec.ja.md#it-colorkinds)<br>[IT-COLORSAME](test-spec.ja.md#it-colorsame)<br>[IT-COLORSVG](test-spec.ja.md#it-colorsvg)<br>[ST-COLOR-01](test-spec.ja.md#st-color-01)<br>[ST-COLOR-02](test-spec.ja.md#st-color-02)<br>[ST-COLOR-03](test-spec.ja.md#st-color-03)<br>[ST-VSCODE-53](test-spec.ja.md#st-vscode-53) | ✅ |
| [REQ-VIEW-06](requirements-spec.ja.md#view) | <a id="spec-view-027"></a>**[SPEC-VIEW-027](specification.ja.md#spec-view-027)** 使う色は、16 進数、CSS の色の名前、transparent、none だけにする。url()・var()・currentColor などの値は、図に当てることも読みに行くこともせず、その前の指定を残す。使えない値、3 つの色のほかの指定、矢印の見た目の指定は、図に出ないことを知らせる | [paintReader](../../src/adapters/node-paint.ts)<br>[unsupportedNotes](../../src/application/diagram-view.ts) | [IT-COLORKINDNOTE](test-spec.ja.md#it-colorkindnote)<br>[IT-COLORNOTE](test-spec.ja.md#it-colornote)<br>[ST-COLOR-04](test-spec.ja.md#st-color-04)<br>[ST-VSCODE-53](test-spec.ja.md#st-vscode-53) | ✅ |
| [REQ-VIEW-06](requirements-spec.ja.md#view) | <a id="spec-view-052"></a>**[SPEC-VIEW-052](specification.ja.md#spec-view-052)** コードに色の指定がなければ、どの図でも、箱はすべて同じ標準の色、同じ種類の枠も同じ色で描く。要素の順番や種類では色を変えない。画面・SVG・PNG で同じ。ガントチャートの done や crit のように、コードに書いた状態だけは、色で見分ける | [boxColors](../../src/application/frame-shape.ts) | [IT-COLORKINDS](test-spec.ja.md#it-colorkinds)<br>[IT-COLORPLAIN](test-spec.ja.md#it-colorplain)<br>[ST-COLOR-05](test-spec.ja.md#st-color-05) | ✅ |
| [REQ-VIEW-07](requirements-spec.ja.md#view) | <a id="spec-view-028"></a>**[SPEC-VIEW-028](specification.ja.md#spec-view-028)** 右下のミニマップに、図全体の形と線、今見えている範囲を縮めて出す。どの図種でも出し、ズーム・移動・図の変更に追従する。図の外を見ているときは、両方が入るようにする | [seenArea](../../src/application/minimap.ts)<br>[minimapArea](../../src/application/minimap.ts)<br>[toMinimap](../../src/ui/Diagram.tsx)<br>[Minimap](../../src/ui/Minimap.tsx) | [ST-MINIMAP-01](test-spec.ja.md#st-minimap-01)<br>[ST-MINIMAP-04](test-spec.ja.md#st-minimap-04)<br>[ST-VSCODE-54](test-spec.ja.md#st-vscode-54)<br>[UT-MINIMAP](test-spec.ja.md#ut-minimap) | ✅ |
| [REQ-VIEW-07](requirements-spec.ja.md#view) | <a id="spec-view-029"></a>**[SPEC-VIEW-029](specification.ja.md#spec-view-029)** ミニマップを押すか引くと、その場所を図の中央に出す。拡大率・選択・本文は変えない | [minimapPoint](../../src/application/minimap.ts)<br>[Minimap](../../src/ui/Minimap.tsx) | [ST-MINIMAP-02](test-spec.ja.md#st-minimap-02)<br>[ST-VSCODE-54](test-spec.ja.md#st-vscode-54)<br>[UT-MINIMAP](test-spec.ja.md#ut-minimap) | ✅ |
| [REQ-VIEW-07](requirements-spec.ja.md#view) | <a id="spec-view-030"></a>**[SPEC-VIEW-030](specification.ja.md#spec-view-030)** ズームのボタンに並ぶボタンで、ミニマップを開閉する。はじめは閉じておき、閉じている間は図に何も重ねない。SVG と PNG には含めない | [Minimap](../../src/ui/Minimap.tsx) | [ST-MINIMAP-03](test-spec.ja.md#st-minimap-03)<br>[ST-MINIMAP-05](test-spec.ja.md#st-minimap-05)<br>[ST-MINIMAP-06](test-spec.ja.md#st-minimap-06) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-031"></a>**[SPEC-VIEW-031](specification.ja.md#spec-view-031)** 図の上の欄は、図に足す操作と、図全体への操作に分けて出す。選択を変えても、上の欄のボタンは増減せず、位置も動かない | [boxOf](../../src/ui/Diagram.tsx) | [ST-BAR-01](test-spec.ja.md#st-bar-01)<br>[ST-BAR-08](test-spec.ja.md#st-bar-08)<br>[ST-BAR-09](test-spec.ja.md#st-bar-09)<br>[ST-BAR-10](test-spec.ja.md#st-bar-10)<br>[ST-BAR-11](test-spec.ja.md#st-bar-11) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-032"></a>**[SPEC-VIEW-032](specification.ja.md#spec-view-032)** 要素を選ぶと、選んだものの名前と、それへの操作をまとめた欄が、すぐ近くに出る。いくつも選ぶと数を出す。出たことは読み上げでも伝える。動かす間、線を引く間、文字を入れる間は隠し、選択を外すと消える | [selectionName](../../src/application/selection-name.ts)<br>[boxOf](../../src/ui/Diagram.tsx)<br>[SelectionBar](../../src/ui/SelectionBar.tsx) | [IT-SELNAME](test-spec.ja.md#it-selname)<br>[ST-BAR-02](test-spec.ja.md#st-bar-02)<br>[ST-BAR-03](test-spec.ja.md#st-bar-03)<br>[ST-BAR-04](test-spec.ja.md#st-bar-04)<br>[ST-BAR-08](test-spec.ja.md#st-bar-08)<br>[ST-VSCODE-43](test-spec.ja.md#st-vscode-43)<br>[ST-VSCODE-44](test-spec.ja.md#st-vscode-44) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-033"></a>**[SPEC-VIEW-033](specification.ja.md#spec-view-033)** 選んだものへの操作の欄は、ほかの要素をいちばん隠さない側に出し、図の欄からはみ出さず、上の欄にも重ならない。図の欄が狭いときは、下の端に出す。Shift か Ctrl を押している間は、欄の下の要素も選べる。Escape で選択を外せる | [placeBar](../../src/application/bar-place.ts)<br>[](../../src/ui/Diagram.tsx)<br>[boxOf](../../src/ui/Diagram.tsx)<br>[SelectionBar](../../src/ui/SelectionBar.tsx) | [ST-BAR-03](test-spec.ja.md#st-bar-03)<br>[ST-BAR-05](test-spec.ja.md#st-bar-05)<br>[ST-BAR-11](test-spec.ja.md#st-bar-11)<br>[ST-BAR-12](test-spec.ja.md#st-bar-12)<br>[ST-BAR-13](test-spec.ja.md#st-bar-13)<br>[UT-BAR](test-spec.ja.md#ut-bar) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-053"></a>**[SPEC-VIEW-053](specification.ja.md#spec-view-053)** 図の欄はスクロールしない。操作の欄のボタンなど、中のものを見える所へ寄せようとしても、図と操作の欄はずれない | [Diagram](../../src/ui/Diagram.tsx) | [ST-BAR-14](test-spec.ja.md#st-bar-14) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-034"></a>**[SPEC-VIEW-034](specification.ja.md#spec-view-034)** フローチャートのノードを足すボタン、ノードの形、矢印の種類は、形や線の見本の絵を付けて選べる。今のものには印を付ける | [PickSet](../../src/ui/PickSet.tsx) | [ST-BAR-06](test-spec.ja.md#st-bar-06)<br>[ST-VSCODE-43](test-spec.ja.md#st-vscode-43)<br>[ST-VSCODE-44](test-spec.ja.md#st-vscode-44) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-035"></a>**[SPEC-VIEW-035](specification.ja.md#spec-view-035)** 上の欄と、選んだものへの操作の欄のボタンにマウスを重ねるか、キーボードで移ると、何をするかの短い説明が出る | [Tips](../../src/ui/Tips.tsx) | [ST-BAR-07](test-spec.ja.md#st-bar-07) | ✅ |
| [REQ-VIEW-09](requirements-spec.ja.md#view) | <a id="spec-view-036"></a>**[SPEC-VIEW-036](specification.ja.md#spec-view-036)** 何もない所から Shift を押しながら引くと、範囲に少しでもかかったノードを、すべて選択に足す。枠と矢印は含めない。そのまま枠で囲んだり、消したりできる | [range](../../src/ui/Diagram.tsx)<br>[useRange](../../src/ui/use-range.ts) | [ST-RANGE-01](test-spec.ja.md#st-range-01)<br>[ST-RANGE-02](test-spec.ja.md#st-range-02)<br>[ST-RANGE-03](test-spec.ja.md#st-range-03)<br>[ST-RANGE-04](test-spec.ja.md#st-range-04)<br>[ST-RANGE-08](test-spec.ja.md#st-range-08)<br>[ST-RANGE-09](test-spec.ja.md#st-range-09)<br>[ST-VSCODE-66](test-spec.ja.md#st-vscode-66) | ✅ |
| [REQ-VIEW-09](requirements-spec.ja.md#view) | <a id="spec-view-037"></a>**[SPEC-VIEW-037](specification.ja.md#spec-view-037)** 引いている間は範囲が見え、Escape でやめると、前の選択が残る。本文と変更履歴は変わらない。Shift を押さずに引くと、これまでどおり画面が動く | [useRange](../../src/ui/use-range.ts) | [ST-RANGE-01](test-spec.ja.md#st-range-01)<br>[ST-RANGE-05](test-spec.ja.md#st-range-05)<br>[ST-RANGE-06](test-spec.ja.md#st-range-06)<br>[ST-RANGE-07](test-spec.ja.md#st-range-07) | ✅ |
| [REQ-VIEW-09](requirements-spec.ja.md#view) | <a id="spec-view-043"></a>**[SPEC-VIEW-043](specification.ja.md#spec-view-043)** 枠で囲めるノードを 1 つだけ選び、図にほかのノードもあるとき、操作の欄に、Shift を押しながらドラッグするとまとめて選べることを出す。一度でもそうして選ぶと、開き直しても出さない。「枠で囲む」の説明には、いつも出す。本文と変更履歴は変わらない | [localRangeUse](../../src/adapters/local-range-use.ts) | [ST-RANGE-10](test-spec.ja.md#st-range-10)<br>[ST-RANGE-11](test-spec.ja.md#st-range-11)<br>[ST-RANGE-12](test-spec.ja.md#st-range-12)<br>[ST-RANGE-13](test-spec.ja.md#st-range-13)<br>[ST-VSCODE-76](test-spec.ja.md#st-vscode-76) | ✅ |
| [REQ-VIEW-10](requirements-spec.ja.md#view) | <a id="spec-view-038"></a>**[SPEC-VIEW-038](specification.ja.md#spec-view-038)** 分岐を角に揃えると、フローチャートのひし形と状態遷移図の choice で、線が角に付く。下向きの図では、上から入り、先へ進む出口のうち先に書いたものが下、もう 1 本が右から出て、戻り線は左に入る。ほかの向きでは流れに合わせて回し、横向きの図のもう 1 本の出口は、上と下の近いほうを使う。3 本目の出口は、残った角を使う。出口が 1 本か 4 本以上のもの、自分に戻る線のあるもの、戻り線の角が残らないものは、もとの描き方のままにする | [decisionsOf](../../src/application/decision-corners.ts)<br>[alignedLayout](../../src/application/decision-layout.ts)<br>[finishLines](../../src/application/decision-layout.ts)<br>[drawAligned](../../src/application/decision-lines.ts) | [IT-CORNER](test-spec.ja.md#it-corner)<br>[ST-CORNER-01](test-spec.ja.md#st-corner-01)<br>[ST-CORNER-02](test-spec.ja.md#st-corner-02)<br>[ST-CORNER-04](test-spec.ja.md#st-corner-04) | ✅ |
| [REQ-VIEW-10](requirements-spec.ja.md#view) | <a id="spec-view-039"></a>**[SPEC-VIEW-039](specification.ja.md#spec-view-039)** 分岐を角に揃えると、まっすぐ進む出口の行き先を、場所があれば、ひし形の真下（横向きなら真横）に置く。ノードは重ならず、手で位置を決めたノードは動かない。線は、ノードを横切らないように引き直す。そう引けない分岐は、もとの線のままにする | [straighten](../../src/application/decision-layout.ts)<br>[alignedLayout](../../src/application/decision-layout.ts)<br>[drawAligned](../../src/application/decision-lines.ts)<br>[rightAngleRoute](../../src/application/right-angle-route.ts) | [IT-STRAIGHT](test-spec.ja.md#it-straight)<br>[ST-CORNER-01](test-spec.ja.md#st-corner-01)<br>[ST-CORNER-02](test-spec.ja.md#st-corner-02) | ✅ |
| [REQ-VIEW-10](requirements-spec.ja.md#view) | <a id="spec-view-040"></a>**[SPEC-VIEW-040](specification.ja.md#spec-view-040)** ブラウザ版では「分岐を角に揃える」で切り替える。はじめはオフで、選んだほうは開き直しても残る。本文と変更履歴は変わらない。SVG と PNG には、画面と同じ線が出る | [localSettings](../../src/adapters/local-settings.ts) | [ST-CORNER-01](test-spec.ja.md#st-corner-01)<br>[ST-CORNER-03](test-spec.ja.md#st-corner-03)<br>[ST-CORNER-04](test-spec.ja.md#st-corner-04) | ✅ |
| [REQ-VIEW-11](requirements-spec.ja.md#view) | <a id="spec-view-041"></a>**[SPEC-VIEW-041](specification.ja.md#spec-view-041)** 流れに揃えると、フローチャートと状態遷移図で、処理には上からだけ入り、下からだけ出る線にする。前へ戻る線と、自分に戻る線も同じにする。ほかの向きでは、流れに合わせて回す。分岐と枠には、どの側からも付けられる。線はほかのノードをよけ、手で位置を決めたノードは動かない。同じ側に集まる線は、場所があれば、曲がる高さをずらして重ねない。ノードどうしが近すぎて通り道がないときだけは、ほかの側に付くことがある | [flowSide](../../src/application/decision-corners.ts)<br>[alignedLayout](../../src/application/decision-layout.ts)<br>[finishLines](../../src/application/decision-layout.ts)<br>[drawAligned](../../src/application/decision-lines.ts) | [IT-FLOW](test-spec.ja.md#it-flow)<br>[ST-FLOW-01](test-spec.ja.md#st-flow-01) | ✅ |
| [REQ-VIEW-11](requirements-spec.ja.md#view) | <a id="spec-view-042"></a>**[SPEC-VIEW-042](specification.ja.md#spec-view-042)** 「流れに揃える」で切り替える。「分岐を角に揃える」とは別に選べ、両方をオンにもできる。はじめはオフで、選んだほうは開き直しても残る。本文と変更履歴は変わらない | [localSettings](../../src/adapters/local-settings.ts) | [ST-FLOW-01](test-spec.ja.md#st-flow-01) | ✅ |
| [REQ-VIEW-12](requirements-spec.ja.md#view) | <a id="spec-view-044"></a>**[SPEC-VIEW-044](specification.ja.md#spec-view-044)** 図の上の「プレゼン」で、プレゼンモードに入る。要素を押すと強調し、別の要素を押すと強調が移り、何もない所を押すと消える。選んだものへの操作の欄、「足す」と「図全体」の欄、線を引く点、矢印の端のつまみは出さない | [findButton](../../src/ui/Diagram.tsx) | [ST-PRESENT-01](test-spec.ja.md#st-present-01)<br>[ST-VSCODE-77](test-spec.ja.md#st-vscode-77) | ✅ |
| [REQ-VIEW-12](requirements-spec.ja.md#view) | <a id="spec-view-045"></a>**[SPEC-VIEW-045](specification.ja.md#spec-view-045)** プレゼンモードでは、どの図種でも、図からの操作で本文が変わらない。ドラッグ、ダブルクリック、Delete、線を引く操作、図での元に戻す・やり直すも含む | [](../../src/ui/use-diagram.ts) | [ST-PRESENT-01](test-spec.ja.md#st-present-01)<br>[ST-PRESENT-02](test-spec.ja.md#st-present-02)<br>[ST-PRESENT-03](test-spec.ja.md#st-present-03)<br>[ST-PRESENT-04](test-spec.ja.md#st-present-04)<br>[ST-PRESENT-05](test-spec.ja.md#st-present-05)<br>[ST-PRESENT-08](test-spec.ja.md#st-present-08)<br>[ST-PRESENT-09](test-spec.ja.md#st-present-09)<br>[ST-PRESENT-10](test-spec.ja.md#st-present-10)<br>[ST-PRESENT-11](test-spec.ja.md#st-present-11)<br>[ST-VSCODE-77](test-spec.ja.md#st-vscode-77) | ✅ |
| [REQ-VIEW-12](requirements-spec.ja.md#view) | <a id="spec-view-046"></a>**[SPEC-VIEW-046](specification.ja.md#spec-view-046)** プレゼンモードでも、拡大・縮小、画面の移動、文字の検索が使える。入るときに、見えている所は動かない。Escape か「終わる」で、編集できる状態に戻る。その間にコードを変えて図が収め直されていても、戻ってきた上の欄は図を隠さない。検索の欄の Escape は、検索だけを閉じる | [](../../src/ui/Diagram.tsx)<br>[](../../src/ui/Diagram.tsx) | [ST-PRESENT-06](test-spec.ja.md#st-present-06)<br>[ST-PRESENT-12](test-spec.ja.md#st-present-12) | ✅ |
| [REQ-VIEW-12](requirements-spec.ja.md#view) | <a id="spec-view-047"></a>**[SPEC-VIEW-047](specification.ja.md#spec-view-047)** プレゼンモードでも、コードを書き換えると図に反映する。モードは覚えず、開き直すと、いつも編集できる状態で開く | [](../../src/ui/use-diagram.ts) | [ST-PRESENT-07](test-spec.ja.md#st-present-07)<br>[ST-VSCODE-77](test-spec.ja.md#st-vscode-77) | ✅ |
| [REQ-VIEW-13](requirements-spec.ja.md#view) | <a id="spec-view-048"></a>**[SPEC-VIEW-048](specification.ja.md#spec-view-048)** 線のジャンプをオンにすると、交わる 2 本の線の片方が、円弧で相手を飛び越える。横に近いほうの線が飛び越え、同じなら後に書いた線が飛び越える。曲がり角や矢印の先に近くて場所がなければ、円弧を小さくするか、相手が飛び越える。近くに並ぶ線は、1 つの円弧でまとめて飛び越える。どちらにも場所がなければ、そのまま交わらせる | [lineJumps](../../src/application/line-jumps.ts)<br>[routePath](../../src/application/route-path.ts) | [ST-JUMP-01](test-spec.ja.md#st-jump-01)<br>[UT-JUMP](test-spec.ja.md#ut-jump) | ✅ |
| [REQ-VIEW-13](requirements-spec.ja.md#view) | <a id="spec-view-049"></a>**[SPEC-VIEW-049](specification.ja.md#spec-view-049)** 「線のジャンプ」で切り替える。はじめはオフで、選んだほうは開き直しても残る。ノードを 2 本以上の線でつなぐ図で出し、シーケンス図とマインドマップでは出さない。本文は変わらず、SVG と PNG にも、画面と同じ円弧が出る | [localSettings](../../src/adapters/local-settings.ts) | [ST-JUMP-01](test-spec.ja.md#st-jump-01)<br>[ST-JUMP-02](test-spec.ja.md#st-jump-02) | ✅ |
| [REQ-VIEW-14](requirements-spec.ja.md#view) | <a id="spec-view-050"></a>**[SPEC-VIEW-050](specification.ja.md#spec-view-050)** ノード・マインドマップの枝・メモの文字に http か https の URL があると、右上に、URL ごとの印を出す。前後の文や句読点は URL に含めず、ほかの種類のアドレスには印を出さない | [linksIn](../../src/domain/links.ts)<br>[LinkMarks](../../src/ui/Diagram.tsx) | [ST-URL-01](test-spec.ja.md#st-url-01)<br>[ST-URL-02](test-spec.ja.md#st-url-02)<br>[UT-URL](test-spec.ja.md#ut-url) | ✅ |
| [REQ-VIEW-14](requirements-spec.ja.md#view) | <a id="spec-view-051"></a>**[SPEC-VIEW-051](specification.ja.md#spec-view-051)** 印を押すと、ブラウザ版では別のタブで、VS Code では Web ブラウザで開く。選択と本文は変わらない。文字の所は、これまでどおり、押すと選び、ダブルクリックで書き換える | [LinkMarks](../../src/ui/Diagram.tsx) | [ST-URL-01](test-spec.ja.md#st-url-01)<br>[ST-URL-03](test-spec.ja.md#st-url-03)<br>[ST-VSCODE-79](test-spec.ja.md#st-vscode-79) | ✅ |

### EDIT — 図からの編集

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | <a id="spec-edit-001"></a>**[SPEC-EDIT-001](specification.ja.md#spec-edit-001)** ノードをダブルクリックしてラベルを変えると、そのラベルの範囲だけを書き換える | [encodeLabel](../../src/domain/label.ts)<br>[planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-RENAME](test-spec.ja.md#it-rename)<br>[ST-FRAME-01](test-spec.ja.md#st-frame-01)<br>[ST-RENAME-01](test-spec.ja.md#st-rename-01)<br>[ST-STICKY-06](test-spec.ja.md#st-sticky-06) | ✅ |
| [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | <a id="spec-edit-002"></a>**[SPEC-EDIT-002](specification.ja.md#spec-edit-002)** Enter か欄の外のクリックで確定し、Shift+Enter で改行し、Escape で取りやめる | [LabelField](../../src/ui/LabelField.tsx) | [ST-EDGE-04](test-spec.ja.md#st-edge-04)<br>[ST-RENAME-02](test-spec.ja.md#st-rename-02)<br>[ST-RENAME-03](test-spec.ja.md#st-rename-03)<br>[ST-RENAME-04](test-spec.ja.md#st-rename-04) | ✅ |
| [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | <a id="spec-edit-003"></a>**[SPEC-EDIT-003](specification.ja.md#spec-edit-003)** 日本語入力の変換中の Enter では、確定しない | [LabelField](../../src/ui/LabelField.tsx) | [ST-RENAME-05](test-spec.ja.md#st-rename-05) | ✅ |
| [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | <a id="spec-edit-004"></a>**[SPEC-EDIT-004](specification.ja.md#spec-edit-004)** 矢印をダブルクリックして、文字を足す・変える・消す | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-EDGE](test-spec.ja.md#it-edge)<br>[ST-EDGE-01](test-spec.ja.md#st-edge-01)<br>[ST-EDGE-02](test-spec.ja.md#st-edge-02)<br>[ST-EDGE-03](test-spec.ja.md#st-edge-03)<br>[ST-EDGE-06](test-spec.ja.md#st-edge-06) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-005"></a>**[SPEC-EDIT-005](specification.ja.md#spec-edit-005)** 四角・角丸・ひし形・丸・円柱のノードを足し、続けてラベルを入力できる | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-ADD](test-spec.ja.md#it-add)<br>[IT-APPEND](test-spec.ja.md#it-append)<br>[ST-ADD-01](test-spec.ja.md#st-add-01) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-006"></a>**[SPEC-EDIT-006](specification.ja.md#spec-edit-006)** 足すノードの ID は、本文のどこにも現れないものにする | [newNodeId](../../src/domain/plan-edit.ts) | [IT-ID](test-spec.ja.md#it-id)<br>[ST-ADD-02](test-spec.ja.md#st-add-02) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-007"></a>**[SPEC-EDIT-007](specification.ja.md#spec-edit-007)** ノードの端から線を引き、別のノードの上で離すと矢印でつなぐ | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-APPEND](test-spec.ja.md#it-append)<br>[IT-CONNECT](test-spec.ja.md#it-connect)<br>[ST-CONNECT-01](test-spec.ja.md#st-connect-01)<br>[ST-CONNECT-02](test-spec.ja.md#st-connect-02)<br>[ST-CONNECT-05](test-spec.ja.md#st-connect-05)<br>[ST-STICKY-11](test-spec.ja.md#st-sticky-11) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-008"></a>**[SPEC-EDIT-008](specification.ja.md#spec-edit-008)** 何もない場所や、引き始めたノードの上で離したときは、何もしない | [Diagram](../../src/ui/Diagram.tsx) | [ST-CONNECT-03](test-spec.ja.md#st-connect-03) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-025"></a>**[SPEC-EDIT-025](specification.ja.md#spec-edit-025)** 図の向きに関係なく、ノードと枠の上下左右のどこからでも線を引け、どこから引いても書くコードは同じになる。シーケンス図の参加者は除く | [PullPoints](../../src/ui/Diagram.tsx) | [ST-CONNECT-05](test-spec.ja.md#st-connect-05)<br>[ST-CONNECT-06](test-spec.ja.md#st-connect-06)<br>[ST-GROUP-13](test-spec.ja.md#st-group-13)<br>[ST-VSCODE-64](test-spec.ja.md#st-vscode-64) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-026"></a>**[SPEC-EDIT-026](specification.ja.md#spec-edit-026)** フローチャートの何もない所をダブルクリックすると、そこに文字の欄が出る。文字を確定すると、その場所を中心に四角のノードを足し、位置を本文に書く。位置を書けない図種は除く | [addNode](../../src/domain/plan-edit.ts)<br>[](../../src/ui/Diagram.tsx)<br>[noteAt](../../src/ui/use-diagram.ts) | [IT-ADDAT](test-spec.ja.md#it-addat)<br>[ST-STICKY-01](test-spec.ja.md#st-sticky-01)<br>[ST-STICKY-02](test-spec.ja.md#st-sticky-02)<br>[ST-STICKY-03](test-spec.ja.md#st-sticky-03)<br>[ST-STICKY-04](test-spec.ja.md#st-sticky-04)<br>[ST-STICKY-10](test-spec.ja.md#st-sticky-10)<br>[ST-STICKY-11](test-spec.ja.md#st-sticky-11)<br>[ST-VSCODE-65](test-spec.ja.md#st-vscode-65) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-027"></a>**[SPEC-EDIT-027](specification.ja.md#spec-edit-027)** 枠の中の何もない所をダブルクリックすると、その場所のいちばん内側の枠に入るノードを足す | [addNode](../../src/domain/plan-edit.ts)<br>[](../../src/ui/Diagram.tsx) | [IT-ADDAT](test-spec.ja.md#it-addat)<br>[ST-STICKY-05](test-spec.ja.md#st-sticky-05)<br>[ST-VSCODE-65](test-spec.ja.md#st-vscode-65) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-028"></a>**[SPEC-EDIT-028](specification.ja.md#spec-edit-028)** ノードと位置は 1 回で書き、1 回の「元に戻す」で一緒に消える。Escape を押すか、文字を入れずに確定したときは、本文も履歴も変えない | [](../../src/ui/Diagram.tsx)<br>[noteAt](../../src/ui/use-diagram.ts) | [ST-STICKY-07](test-spec.ja.md#st-sticky-07)<br>[ST-STICKY-08](test-spec.ja.md#st-sticky-08)<br>[ST-VSCODE-65](test-spec.ja.md#st-vscode-65) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-029"></a>**[SPEC-EDIT-029](specification.ja.md#spec-edit-029)** ダブルクリックで足しても、表示の位置と拡大率を変えず、続けて次を書ける | [keepsView](../../src/ui/Diagram.tsx) | [ST-STICKY-01](test-spec.ja.md#st-sticky-01)<br>[ST-STICKY-02](test-spec.ja.md#st-sticky-02)<br>[ST-STICKY-03](test-spec.ja.md#st-sticky-03)<br>[ST-VSCODE-68](test-spec.ja.md#st-vscode-68) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-030"></a>**[SPEC-EDIT-030](specification.ja.md#spec-edit-030)** フローチャートで選んだノードを一つでも複数でもコピーして貼り付け、または複製できる。新しい ID を付け、名前と形、選択内の矢印だけを保ってまとめてずらす。1 回で取り消せ、コード欄のキー操作は保つ。安全に書けなければ理由を示して断る | [isOnlyChange](../../src/application/one-change-check.ts)<br>[copyNodes](../../src/domain/plan-edit.ts)<br>[pasteNodes](../../src/domain/plan-edit.ts)<br>[copySelection](../../src/ui/Diagram.tsx) | [IT-COPY](test-spec.ja.md#it-copy)<br>[ST-DUP-01](test-spec.ja.md#st-dup-01)<br>[ST-DUP-02](test-spec.ja.md#st-dup-02)<br>[ST-VSCODE-80](test-spec.ja.md#st-vscode-80) | ✅ |
| [REQ-EDIT-01-03](requirements-spec.ja.md#edit) | <a id="spec-edit-009"></a>**[SPEC-EDIT-009](specification.ja.md#spec-edit-009)** 選んだノードと矢印を、Delete・Backspace・ボタンで消す。Ctrl か Shift を押しながら選ぶと、まとめて消せる | [Diagram](../../src/ui/Diagram.tsx) | [ST-DELETE-01](test-spec.ja.md#st-delete-01)<br>[ST-DELETE-02](test-spec.ja.md#st-delete-02)<br>[ST-DELETE-03](test-spec.ja.md#st-delete-03)<br>[ST-DELETE-04](test-spec.ja.md#st-delete-04)<br>[ST-DELETE-05](test-spec.ja.md#st-delete-05)<br>[ST-RANGE-03](test-spec.ja.md#st-range-03) | ✅ |
| [REQ-EDIT-01-03](requirements-spec.ja.md#edit) | <a id="spec-edit-010"></a>**[SPEC-EDIT-010](specification.ja.md#spec-edit-010)** ノードを消すと、つながる矢印と、それを指す書式なども消す。矢印を消しても、両端のノードは残す | [planRemoval](../../src/domain/remove.ts) | [IT-DELETE](test-spec.ja.md#it-delete)<br>[ST-DELETE-01](test-spec.ja.md#st-delete-01)<br>[ST-DELETE-02](test-spec.ja.md#st-delete-02)<br>[ST-VSCODE-05](test-spec.ja.md#st-vscode-05) | ✅ |
| [REQ-EDIT-01-03](requirements-spec.ja.md#edit) | <a id="spec-edit-011"></a>**[SPEC-EDIT-011](specification.ja.md#spec-edit-011)** 文字を入力している間の Delete と Backspace では、図から消さない | [isTyping](../../src/ui/diagram-keys.ts) | [ST-DELETE-06](test-spec.ja.md#st-delete-06) | ✅ |
| [REQ-EDIT-01-04](requirements-spec.ja.md#edit) | <a id="spec-edit-014"></a>**[SPEC-EDIT-014](specification.ja.md#spec-edit-014)** フローチャートとスイムレーン図で矢印を 1 本選ぶと、両端に丸が出る。丸を別のノードへ引いて離すと、その端のつなぎ先が変わり、矢印は選ばれたままになる | [planReconnect](../../src/domain/reconnect.ts)<br>[EdgeEnds](../../src/ui/EdgeEnds.tsx) | [IT-RECONNECT](test-spec.ja.md#it-reconnect)<br>[ST-RECONNECT-01](test-spec.ja.md#st-reconnect-01)<br>[ST-RECONNECT-03](test-spec.ja.md#st-reconnect-03)<br>[ST-VSCODE-42](test-spec.ja.md#st-vscode-42) | ✅ |
| [REQ-EDIT-01-04](requirements-spec.ja.md#edit) | <a id="spec-edit-015"></a>**[SPEC-EDIT-015](specification.ja.md#spec-edit-015)** 矢印の種類と文字、ほかの矢印、ノードの定義と入っている枠、矢印の順番と linkStyle の対象を保つ | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planReconnect](../../src/domain/reconnect.ts) | [IT-RECONNECT](test-spec.ja.md#it-reconnect)<br>[IT-RECONNECTALL](test-spec.ja.md#it-reconnectall)<br>[IT-RECONNECTFRAME](test-spec.ja.md#it-reconnectframe)<br>[ST-RECONNECT-01](test-spec.ja.md#st-reconnect-01)<br>[ST-VSCODE-42](test-spec.ja.md#st-vscode-42) | ✅ |
| [REQ-EDIT-01-04](requirements-spec.ja.md#edit) | <a id="spec-edit-016"></a>**[SPEC-EDIT-016](specification.ja.md#spec-edit-016)** 何もない所か同じノードの上で離すか、Escape を押すと、何も変えない。安全に付け替えられないときは、理由を出して断る | [planReconnect](../../src/domain/reconnect.ts)<br>[EdgeEnds](../../src/ui/EdgeEnds.tsx) | [IT-RECONNECTALL](test-spec.ja.md#it-reconnectall)<br>[IT-RECONNECTREFUSE](test-spec.ja.md#it-reconnectrefuse)<br>[ST-RECONNECT-02](test-spec.ja.md#st-reconnect-02) | ✅ |
| [REQ-EDIT-01-05](requirements-spec.ja.md#edit) | <a id="spec-edit-017"></a>**[SPEC-EDIT-017](specification.ja.md#spec-edit-017)** 実線の矢印（-->）、点線の矢印（-.->）、太線の矢印（==>）、矢印なしの線（---、-.-、===）を、図と SVG・PNG で描き分ける | [EDGE_KINDS](../../src/adapters/mermaid-parser.ts)<br>[](../../src/application/route-path.ts) | [ST-ARROW-01](test-spec.ja.md#st-arrow-01) | ✅ |
| [REQ-EDIT-01-05](requirements-spec.ja.md#edit) | <a id="spec-edit-018"></a>**[SPEC-EDIT-018](specification.ja.md#spec-edit-018)** フローチャートとスイムレーン図で矢印を 1 本選ぶと、実線・点線・太線の矢印と、矢印なしの線を選べる。両端、文字とその書き方、長さ、矢印の順番、linkStyle の対象を保つ | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planArrowKind](../../src/domain/arrow-kind.ts)<br>[ArrowTools](../../src/ui/ArrowTools.tsx) | [IT-ARROWKIND](test-spec.ja.md#it-arrowkind)<br>[ST-ARROW-02](test-spec.ja.md#st-arrow-02)<br>[ST-ARROW-03](test-spec.ja.md#st-arrow-03)<br>[ST-VSCODE-43](test-spec.ja.md#st-vscode-43) | ✅ |
| [REQ-EDIT-01-05](requirements-spec.ja.md#edit) | <a id="spec-edit-019"></a>**[SPEC-EDIT-019](specification.ja.md#spec-edit-019)** 同じ 2 点間の複数の矢印、つながった書き方、& でまとめた書き方でも、選んだ 1 本だけを変える。安全に変えられないときは、理由を出して断る | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planArrowKind](../../src/domain/arrow-kind.ts) | [IT-ARROWKINDONE](test-spec.ja.md#it-arrowkindone)<br>[ST-ARROW-02](test-spec.ja.md#st-arrow-02)<br>[ST-ARROW-03](test-spec.ja.md#st-arrow-03)<br>[ST-VSCODE-43](test-spec.ja.md#st-vscode-43) | ✅ |
| [REQ-EDIT-01-06](requirements-spec.ja.md#edit) | <a id="spec-edit-020"></a>**[SPEC-EDIT-020](specification.ja.md#spec-edit-020)** フローチャートとスイムレーン図でノードを 1 つ選ぶと、四角・角丸・ひし形・丸・円柱を選べる。ID・ラベル・矢印・位置・スタイルを保ち、矢印は新しい形の輪郭につなぎ直す | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planNodeShape](../../src/domain/node-shape.ts) | [IT-SHAPE](test-spec.ja.md#it-shape)<br>[ST-SHAPE-01](test-spec.ja.md#st-shape-01)<br>[ST-SHAPE-02](test-spec.ja.md#st-shape-02)<br>[ST-SHAPE-03](test-spec.ja.md#st-shape-03)<br>[ST-SHAPE-04](test-spec.ja.md#st-shape-04)<br>[ST-VSCODE-44](test-spec.ja.md#st-vscode-44) | ✅ |
| [REQ-EDIT-01-06](requirements-spec.ja.md#edit) | <a id="spec-edit-021"></a>**[SPEC-EDIT-021](specification.ja.md#spec-edit-021)** 同じノードを何か所に書いてあっても、形を決めている 1 か所だけを変える。新しい括弧の中で読めなくなるラベルは、引用符で囲む。形やラベルを @{ } で書いたノードは、理由を出して断る | [toShapePlace](../../src/adapters/mermaid-parser.ts)<br>[planNodeShape](../../src/domain/node-shape.ts) | [IT-SHAPESAFE](test-spec.ja.md#it-shapesafe)<br>[ST-SHAPE-01](test-spec.ja.md#st-shape-01)<br>[ST-SHAPE-03](test-spec.ja.md#st-shape-03)<br>[ST-VSCODE-44](test-spec.ja.md#st-vscode-44) | ✅ |
| [REQ-EDIT-01-07](requirements-spec.ja.md#edit) | <a id="spec-edit-022"></a>**[SPEC-EDIT-022](specification.ja.md#spec-edit-022)** フローチャートとスイムレーン図では、図の上に、今の向きを示し、TB・TD・BT・LR・RL を選べる欄が出る。選ぶと、画面と SVG・PNG のノードが新しい向きに並ぶ | [directionPlace](../../src/domain/direction.ts)<br>[planDirection](../../src/domain/direction.ts) | [IT-DIRECTION](test-spec.ja.md#it-direction)<br>[ST-DIRECTION-01](test-spec.ja.md#st-direction-01)<br>[ST-DIRECTION-03](test-spec.ja.md#st-direction-03)<br>[ST-DIRECTION-04](test-spec.ja.md#st-direction-04)<br>[ST-DIRECTION-05](test-spec.ja.md#st-direction-05)<br>[ST-VSCODE-55](test-spec.ja.md#st-vscode-55) | ✅ |
| [REQ-EDIT-01-07](requirements-spec.ja.md#edit) | <a id="spec-edit-023"></a>**[SPEC-EDIT-023](specification.ja.md#spec-edit-023)** 見出しの向きだけを書き換える。graph や flowchart の書き方、サブグラフの中の向き、そのほかの本文を保つ。見出しに向きがなければ、書き足す | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planDirection](../../src/domain/direction.ts) | [IT-DIRECTIONSAFE](test-spec.ja.md#it-directionsafe)<br>[ST-DIRECTION-01](test-spec.ja.md#st-direction-01)<br>[ST-DIRECTION-05](test-spec.ja.md#st-direction-05)<br>[ST-VSCODE-55](test-spec.ja.md#st-vscode-55) | ✅ |
| [REQ-EDIT-01-07](requirements-spec.ja.md#edit) | <a id="spec-edit-024"></a>**[SPEC-EDIT-024](specification.ja.md#spec-edit-024)** 向きを変えても、手で決めた位置は消さない。そのノードを動かしていないことと、すべてを並べ直す方法を知らせる | [onSetDirection](../../src/ui/use-diagram.ts) | [ST-DIRECTION-02](test-spec.ja.md#st-direction-02)<br>[ST-VSCODE-55](test-spec.ja.md#st-vscode-55) | ✅ |
| [REQ-EDIT-02](requirements-spec.ja.md#edit) | <a id="spec-edit-012"></a>**[SPEC-EDIT-012](specification.ja.md#spec-edit-012)** 本文に誤りがある間は、図からの編集を断り、理由を出す | [useDiagram](../../src/ui/use-diagram.ts) | [IT-ADDAT](test-spec.ja.md#it-addat)<br>[ST-ADD-03](test-spec.ja.md#st-add-03)<br>[ST-MOVE-09](test-spec.ja.md#st-move-09)<br>[ST-RENAME-06](test-spec.ja.md#st-rename-06)<br>[ST-STICKY-09](test-spec.ja.md#st-sticky-09) | ✅ |
| [REQ-EDIT-02](requirements-spec.ja.md#edit) | <a id="spec-edit-013"></a>**[SPEC-EDIT-013](specification.ja.md#spec-edit-013)** 安全に書き換えられない書き方なら、断って理由を出す | [isCleanRemoval](../../src/application/removal-check.ts)<br>[planEdit](../../src/domain/plan-edit.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-EDGE](test-spec.ja.md#it-edge)<br>[IT-RENAME](test-spec.ja.md#it-rename)<br>[ST-DELETE-07](test-spec.ja.md#st-delete-07)<br>[ST-EDGE-05](test-spec.ja.md#st-edge-05)<br>[ST-RENAME-07](test-spec.ja.md#st-rename-07) | ✅ |

### MOVE — 配置の調整

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-001"></a>**[SPEC-MOVE-001](specification.ja.md#spec-move-001)** ノードをドラッグして離すと、その位置を本文に書く。ほかのノードは動かさない。別の枠へ移すときは SPEC-GROUP-012 に従う | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-MOVE](test-spec.ja.md#it-move)<br>[ST-MOVE-01](test-spec.ja.md#st-move-01)<br>[ST-MOVE-02](test-spec.ja.md#st-move-02)<br>[ST-MOVE-12](test-spec.ja.md#st-move-12)<br>[ST-NODEFRAME-03](test-spec.ja.md#st-nodeframe-03)<br>[ST-NODEFRAME-08](test-spec.ja.md#st-nodeframe-08)<br>[ST-VSCODE-05](test-spec.ja.md#st-vscode-05) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-002"></a>**[SPEC-MOVE-002](specification.ja.md#spec-move-002)** 本文に位置が書かれたノードは、その位置に表示する | [mermaidParser](../../src/adapters/mermaid-parser.ts)<br>[placeNodes](../../src/application/placement.ts) | [IT-POS](test-spec.ja.md#it-pos)<br>[ST-MOVE-04](test-spec.ja.md#st-move-04)<br>[UT-PLACE](test-spec.ja.md#ut-place) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-003"></a>**[SPEC-MOVE-003](specification.ja.md#spec-move-003)** 動かしている間も、つながる矢印を付いてこさせる | [placeNodes](../../src/application/placement.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-MOVE-03](test-spec.ja.md#st-move-03)<br>[UT-PLACE](test-spec.ja.md#ut-place) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-004"></a>**[SPEC-MOVE-004](specification.ja.md#spec-move-004)** `min_drag`（5 px）より短い移動では、位置を書かない | [Diagram](../../src/ui/Diagram.tsx) | [ST-MOVE-08](test-spec.ja.md#st-move-08) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-007"></a>**[SPEC-MOVE-007](specification.ja.md#spec-move-007)** ノードを押している間に図が並び直すか表示の位置が変わっても、ポインターの画面上での動きが `min_drag`（5 px）より短ければ、クリックとみなす。そのノードを選び、本文は変えない | [press](../../src/ui/Diagram.tsx) | [ST-MOVE-11](test-spec.ja.md#st-move-11)<br>[ST-MOVE-12](test-spec.ja.md#st-move-12)<br>[ST-MOVE-13](test-spec.ja.md#st-move-13) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-005"></a>**[SPEC-MOVE-005](specification.ja.md#spec-move-005)** 決めた位置をすべて消して、自動の配置に戻せる | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-MOVE](test-spec.ja.md#it-move)<br>[IT-RESET](test-spec.ja.md#it-reset)<br>[ST-MOVE-07](test-spec.ja.md#st-move-07) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-006"></a>**[SPEC-MOVE-006](specification.ja.md#spec-move-006)** ラベルを変えても位置を残し、ノードを消すと位置も消す | [planRemoval](../../src/domain/remove.ts) | [IT-DELETE](test-spec.ja.md#it-delete)<br>[ST-DELETE-08](test-spec.ja.md#st-delete-08)<br>[ST-MOVE-05](test-spec.ja.md#st-move-05) | ✅ |

### HIST — 元に戻す

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-HIST-01](requirements-spec.ja.md#hist) | <a id="spec-hist-001"></a>**[SPEC-HIST-001](specification.ja.md#spec-hist-001)** コードの編集と図の操作を、行った順に 1 つずつ元に戻し、やり直す。どちらの側からでも同じ | [App](../../src/ui/App.tsx)<br>[CodeEditor](../../src/ui/CodeEditor.tsx) | [ST-CONNECT-04](test-spec.ja.md#st-connect-04)<br>[ST-DELETE-03](test-spec.ja.md#st-delete-03)<br>[ST-EDGE-02](test-spec.ja.md#st-edge-02)<br>[ST-MOVE-06](test-spec.ja.md#st-move-06)<br>[ST-NODEFRAME-01](test-spec.ja.md#st-nodeframe-01)<br>[ST-RANGE-06](test-spec.ja.md#st-range-06)<br>[ST-RENAME-08](test-spec.ja.md#st-rename-08)<br>[ST-STICKY-07](test-spec.ja.md#st-sticky-07)<br>[ST-UNDO-01](test-spec.ja.md#st-undo-01)<br>[ST-UNDO-02](test-spec.ja.md#st-undo-02)<br>[ST-UNDO-03](test-spec.ja.md#st-undo-03)<br>[ST-UNDO-05](test-spec.ja.md#st-undo-05) | ✅ |
| [REQ-HIST-01](requirements-spec.ja.md#hist) | <a id="spec-hist-002"></a>**[SPEC-HIST-002](specification.ja.md#spec-hist-002)** 図の文字を編集している間は、その欄の中だけで戻す | [isTyping](../../src/ui/diagram-keys.ts) | [ST-UNDO-04](test-spec.ja.md#st-undo-04) | ✅ |

### FILE — ファイルと下書き

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-FILE-01](requirements-spec.ja.md#file) | <a id="spec-file-001"></a>**[SPEC-FILE-001](specification.ja.md#spec-file-001)** ファイルを開いて上書き保存する。新しい図は、保存先を選んで保存する | [browserFiles](../../src/adapters/browser-files.ts)<br>[App](../../src/ui/App.tsx) | [ST-FILE-01](test-spec.ja.md#st-file-01)<br>[ST-FILE-03](test-spec.ja.md#st-file-03) | ✅ |
| [REQ-FILE-01](requirements-spec.ja.md#file) | <a id="spec-file-002"></a>**[SPEC-FILE-002](specification.ja.md#spec-file-002)** 触っていない行は、改行コードと BOM を含めて元と同じまま保存する | [toEditorText](../../src/application/line-endings.ts)<br>[restoreEndings](../../src/application/line-endings.ts) | [ST-FILE-02](test-spec.ja.md#st-file-02)<br>[UT-EOL](test-spec.ja.md#ut-eol) | ✅ |
| [REQ-FILE-01](requirements-spec.ja.md#file) | <a id="spec-file-003"></a>**[SPEC-FILE-003](specification.ja.md#spec-file-003)** ファイルを直接扱えないブラウザでは、ダウンロードで保存する | [browserFiles](../../src/adapters/browser-files.ts) | [ST-FILE-09](test-spec.ja.md#st-file-09) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-004"></a>**[SPEC-FILE-004](specification.ja.md#spec-file-004)** 保存していない変更は、確かめてから捨てる | [App](../../src/ui/App.tsx) | [ST-FILE-04](test-spec.ja.md#st-file-04)<br>[ST-FILE-05](test-spec.ja.md#st-file-05) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-005"></a>**[SPEC-FILE-005](specification.ja.md#spec-file-005)** 開いた後にほかで書き換えられたファイルは、確かめてから上書きする | [browserFiles](../../src/adapters/browser-files.ts)<br>[App](../../src/ui/App.tsx) | [ST-FILE-06](test-spec.ja.md#st-file-06) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-006"></a>**[SPEC-FILE-006](specification.ja.md#spec-file-006)** UTF-8 でないファイルは、壊さないように開くのを断る | [browserFiles](../../src/adapters/browser-files.ts) | [ST-FILE-07](test-spec.ja.md#st-file-07) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-007"></a>**[SPEC-FILE-007](specification.ja.md#spec-file-007)** 別のファイルを開いたら、前の図と履歴を残さない | [App](../../src/ui/App.tsx) | [ST-FILE-08](test-spec.ja.md#st-file-08) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-008"></a>**[SPEC-FILE-008](specification.ja.md#spec-file-008)** 書きかけの本文は、再読み込みしても残す。下書きが壊れていても起動する | [localDrafts](../../src/adapters/local-drafts.ts)<br>[App](../../src/ui/App.tsx) | [ST-DRAFT-01](test-spec.ja.md#st-draft-01)<br>[ST-DRAFT-02](test-spec.ja.md#st-draft-02) | ✅ |

### EXPORT — 画像と、Mermaid での確認

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-001"></a>**[SPEC-EXPORT-001](specification.ja.md#spec-export-001)** 今の本文の図を、見えている配置のまま SVG に書き出す。拡大や選択の状態は入れない | [toSvg](../../src/application/diagram-svg.ts)<br>[imageFileName](../../src/application/image-file.ts)<br>[download](../../src/ui/download.ts)<br>[useImages](../../src/ui/use-images.tsx) | [ST-EXPORT-01](test-spec.ja.md#st-export-01)<br>[ST-EXPORT-03](test-spec.ja.md#st-export-03)<br>[ST-EXPORT-04](test-spec.ja.md#st-export-04)<br>[ST-EXPORT-06](test-spec.ja.md#st-export-06)<br>[ST-EXPORT-07](test-spec.ja.md#st-export-07)<br>[ST-EXPORT-08](test-spec.ja.md#st-export-08)<br>[ST-NODEFRAME-07](test-spec.ja.md#st-nodeframe-07)<br>[UT-IMAGE](test-spec.ja.md#ut-image)<br>[UT-SVG](test-spec.ja.md#ut-svg) | ✅ |
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-002"></a>**[SPEC-EXPORT-002](specification.ja.md#spec-export-002)** PNG は、SVG の `png_scale`（2 倍）の細かさで書き出す | [download](../../src/ui/download.ts)<br>[toPng](../../src/ui/image-data.ts)<br>[imageData](../../src/ui/image-data.ts) | [ST-EXPORT-02](test-spec.ja.md#st-export-02) | ✅ |
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-003"></a>**[SPEC-EXPORT-003](specification.ja.md#spec-export-003)** 書き出せないときは、理由を出す | [useImages](../../src/ui/use-images.tsx) | [ST-EXPORT-05](test-spec.ja.md#st-export-05)<br>[ST-VSCODE-14](test-spec.ja.md#st-vscode-14) | ✅ |
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-009"></a>**[SPEC-EXPORT-009](specification.ja.md#spec-export-009)** 図全体を、PNG の書き出しと同じ画像として、ファイルに保存せずにクリップボードへコピーできる。コピーしたことを知らせる | [copyImage](../../src/ui/copy-image.ts)<br>[toPng](../../src/ui/image-data.ts)<br>[useImages](../../src/ui/use-images.tsx) | [ST-COPY-01](test-spec.ja.md#st-copy-01)<br>[ST-COPY-02](test-spec.ja.md#st-copy-02)<br>[ST-VSCODE-62](test-spec.ja.md#st-vscode-62) | ✅ |
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-010"></a>**[SPEC-EXPORT-010](specification.ja.md#spec-export-010)** 許可がない、対応していないなどでコピーできないときは、理由と、代わりに PNG で保存できることを出す | [copyImage](../../src/ui/copy-image.ts) | [ST-COPY-03](test-spec.ja.md#st-copy-03)<br>[ST-COPY-04](test-spec.ja.md#st-copy-04) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-004"></a>**[SPEC-EXPORT-004](specification.ja.md#spec-export-004)** 今の本文を、本物の Mermaid で描いて表示する | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[Preview](../../src/ui/Preview.tsx) | [IT-RENDER](test-spec.ja.md#it-render)<br>[ST-PREVIEW-01](test-spec.ja.md#st-preview-01) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-005"></a>**[SPEC-EXPORT-005](specification.ja.md#spec-export-005)** その図を、SVG と PNG に書き出す | [imageFileName](../../src/application/image-file.ts)<br>[Preview](../../src/ui/Preview.tsx)<br>[download](../../src/ui/download.ts)<br>[imageData](../../src/ui/image-data.ts) | [ST-PREVIEW-02](test-spec.ja.md#st-preview-02)<br>[UT-IMAGE](test-spec.ja.md#ut-image) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-006"></a>**[SPEC-EXPORT-006](specification.ja.md#spec-export-006)** 動かした位置が反映されないときは、そのことを知らせる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[Preview](../../src/ui/Preview.tsx) | [IT-RENDER](test-spec.ja.md#it-render)<br>[ST-PREVIEW-03](test-spec.ja.md#st-preview-03) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-007"></a>**[SPEC-EXPORT-007](specification.ja.md#spec-export-007)** 本文に誤りがあれば、開かずに理由を出す | [useImages](../../src/ui/use-images.tsx) | [ST-PREVIEW-04](test-spec.ja.md#st-preview-04)<br>[ST-VSCODE-14](test-spec.ja.md#st-vscode-14) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-008"></a>**[SPEC-EXPORT-008](specification.ja.md#spec-export-008)** 確認の画面を開いている間のキー操作は、後ろの図に効かせない | [isCovered](../../src/ui/diagram-keys.ts) | [ST-PREVIEW-05](test-spec.ja.md#st-preview-05)<br>[ST-VSCODE-13](test-spec.ja.md#st-vscode-13) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-011"></a>**[SPEC-EXPORT-011](specification.ja.md#spec-export-011)** Mermaid での確認画面とそこから書き出す画像は、白黒とグレーを基本とし、本文で指定した色やテーマを残す。本文と編集画面の配色は変えない | [fills](../../src/adapters/mermaid-renderer.ts) | [IT-PREVIEWTHEME](test-spec.ja.md#it-previewtheme)<br>[IT-RENDERCOLOR](test-spec.ja.md#it-rendercolor)<br>[ST-PREVIEW-06](test-spec.ja.md#st-preview-06) | ✅ |

### VSC — VS Code の拡張機能

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-001"></a>**[SPEC-VSC-001](specification.ja.md#spec-vsc-001)** .mmd か .mermaid を開くと、コードの右の列に図も開く。入力の位置はコードに残す | [openBeside](../../src/vscode/extension.ts)<br>[openDiagramOf](../../src/vscode/extension.ts) | [ST-VSCODE-01](test-spec.ja.md#st-vscode-01) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-013"></a>**[SPEC-VSC-013](specification.ja.md#spec-vsc-013)** 図のタブには「図エディタ」とファイル名を出し、コードのタブと見分けられるようにする | [](../../src/vscode/extension.ts) | [ST-VSCODE-17](test-spec.ja.md#st-vscode-17)<br>[ST-VSCODE-21](test-spec.ja.md#st-vscode-21) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-002"></a>**[SPEC-VSC-002](specification.ja.md#spec-vsc-002)** 別のファイルやタブを選んだときも、コードは左、図は右の列に出す | [openBeside](../../src/vscode/extension.ts)<br>[openDiagramOf](../../src/vscode/extension.ts) | [ST-VSCODE-09](test-spec.ja.md#st-vscode-09)<br>[ST-VSCODE-22](test-spec.ja.md#st-vscode-22)<br>[ST-VSCODE-23](test-spec.ja.md#st-vscode-23) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-003"></a>**[SPEC-VSC-003](specification.ja.md#spec-vsc-003)** 自動で開かない設定と、ボタンで図を開く方法を用意する。閉じた図は、そのコードに切り替えるまで開き直さない | [openDiagramOf](../../src/vscode/extension.ts) | [ST-VSCODE-07](test-spec.ja.md#st-vscode-07)<br>[ST-VSCODE-10](test-spec.ja.md#st-vscode-10)<br>[ST-VSCODE-22](test-spec.ja.md#st-vscode-22) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-025"></a>**[SPEC-VSC-025](specification.ja.md#spec-vsc-025)** Shift を押しながらのドラッグで選んだことを VS Code に残し、後から開いた図では案内しない | [hostEnd](../../src/application/document-link.ts)<br>[rangeUse](../../src/ui/EmbeddedApp.tsx)<br>[](../../src/vscode/extension.ts) | [ST-VSCODE-76](test-spec.ja.md#st-vscode-76)<br>[UT-RANGEUSE](test-spec.ja.md#ut-rangeuse) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-004"></a>**[SPEC-VSC-004](specification.ja.md#spec-vsc-004)** コードを変えると、図に反映する | [viewEnd](../../src/application/document-link.ts)<br>[EmbeddedApp](../../src/ui/EmbeddedApp.tsx) | [ST-VSCODE-02](test-spec.ja.md#st-vscode-02) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-005"></a>**[SPEC-VSC-005](specification.ja.md#spec-vsc-005)** 図を操作すると、本文の該当箇所だけを書き換える。改行コードは変えない | [hostEnd](../../src/application/document-link.ts)<br>[positionOf](../../src/application/document-link.ts)<br>[EmbeddedApp](../../src/ui/EmbeddedApp.tsx) | [ST-VSCODE-03](test-spec.ja.md#st-vscode-03)<br>[ST-VSCODE-05](test-spec.ja.md#st-vscode-05)<br>[ST-VSCODE-08](test-spec.ja.md#st-vscode-08)<br>[ST-VSCODE-27](test-spec.ja.md#st-vscode-27)<br>[ST-VSCODE-28](test-spec.ja.md#st-vscode-28)<br>[ST-VSCODE-29](test-spec.ja.md#st-vscode-29)<br>[ST-VSCODE-30](test-spec.ja.md#st-vscode-30)<br>[ST-VSCODE-31](test-spec.ja.md#st-vscode-31)<br>[ST-VSCODE-32](test-spec.ja.md#st-vscode-32)<br>[ST-VSCODE-39](test-spec.ja.md#st-vscode-39)<br>[ST-VSCODE-49](test-spec.ja.md#st-vscode-49)<br>[ST-VSCODE-50](test-spec.ja.md#st-vscode-50)<br>[ST-VSCODE-51](test-spec.ja.md#st-vscode-51)<br>[ST-VSCODE-53](test-spec.ja.md#st-vscode-53)<br>[ST-VSCODE-54](test-spec.ja.md#st-vscode-54)<br>[ST-VSCODE-55](test-spec.ja.md#st-vscode-55)<br>[ST-VSCODE-56](test-spec.ja.md#st-vscode-56)<br>[ST-VSCODE-57](test-spec.ja.md#st-vscode-57)<br>[ST-VSCODE-58](test-spec.ja.md#st-vscode-58)<br>[ST-VSCODE-59](test-spec.ja.md#st-vscode-59)<br>[ST-VSCODE-60](test-spec.ja.md#st-vscode-60)<br>[ST-VSCODE-63](test-spec.ja.md#st-vscode-63)<br>[ST-VSCODE-64](test-spec.ja.md#st-vscode-64)<br>[ST-VSCODE-65](test-spec.ja.md#st-vscode-65)<br>[ST-VSCODE-66](test-spec.ja.md#st-vscode-66)<br>[ST-VSCODE-67](test-spec.ja.md#st-vscode-67)<br>[ST-VSCODE-80](test-spec.ja.md#st-vscode-80) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-006"></a>**[SPEC-VSC-006](specification.ja.md#spec-vsc-006)** 図の操作を、図の画面からも 1 回ずつ元に戻し、やり直せる | [hostEnd](../../src/application/document-link.ts)<br>[EmbeddedApp](../../src/ui/EmbeddedApp.tsx)<br>[](../../src/vscode/extension.ts) | [ST-VSCODE-04](test-spec.ja.md#st-vscode-04)<br>[ST-VSCODE-52](test-spec.ja.md#st-vscode-52)<br>[ST-VSCODE-68](test-spec.ja.md#st-vscode-68) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-007"></a>**[SPEC-VSC-007](specification.ja.md#spec-vsc-007)** 図の文字を入力している途中の Ctrl+S では、その文字も入れて保存する | [hostEnd](../../src/application/document-link.ts)<br>[EmbeddedApp](../../src/ui/EmbeddedApp.tsx) | [ST-VSCODE-06](test-spec.ja.md#st-vscode-06) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-008"></a>**[SPEC-VSC-008](specification.ja.md#spec-vsc-008)** 図の操作と本文の変更が行き違ったときは、古い位置で書き換えずに断り、今の本文の図に戻す | [hostEnd](../../src/application/document-link.ts)<br>[viewEnd](../../src/application/document-link.ts) | [UT-LINK](test-spec.ja.md#ut-link) | ✅ |
| [REQ-VSC-02](requirements-spec.ja.md#vsc) | <a id="spec-vsc-009"></a>**[SPEC-VSC-009](specification.ja.md#spec-vsc-009)** 見えている配置のまま、SVG と PNG を選んだ場所に保存する | [imageFileName](../../src/application/image-file.ts)<br>[useImages](../../src/ui/use-images.tsx)<br>[saveImage](../../src/vscode/extension.ts) | [ST-VSCODE-11](test-spec.ja.md#st-vscode-11)<br>[ST-VSCODE-12](test-spec.ja.md#st-vscode-12)<br>[UT-IMAGE](test-spec.ja.md#ut-image) | ✅ |
| [REQ-VSC-02](requirements-spec.ja.md#vsc) | <a id="spec-vsc-010"></a>**[SPEC-VSC-010](specification.ja.md#spec-vsc-010)** 本物の Mermaid で描いた図を表示し、SVG と PNG で保存する | [imageFileName](../../src/application/image-file.ts)<br>[useImages](../../src/ui/use-images.tsx)<br>[saveImage](../../src/vscode/extension.ts) | [ST-VSCODE-13](test-spec.ja.md#st-vscode-13)<br>[UT-IMAGE](test-spec.ja.md#ut-image) | ✅ |
| [REQ-VSC-03](requirements-spec.ja.md#vsc) | <a id="spec-vsc-011"></a>**[SPEC-VSC-011](specification.ja.md#spec-vsc-011)** 誤りのある場所に波線を引き、「問題」の一覧に理由を出す。直すか閉じると消す。図を開いていなくても働く | [codeProblems](../../src/application/code-problems.ts)<br>[watchProblems](../../src/vscode/problems.ts) | [ST-VSCODE-19](test-spec.ja.md#st-vscode-19)<br>[ST-VSCODE-20](test-spec.ja.md#st-vscode-20)<br>[UT-PROBLEMS](test-spec.ja.md#ut-problems) | ✅ |
| [REQ-VSC-03](requirements-spec.ja.md#vsc) | <a id="spec-vsc-012"></a>**[SPEC-VSC-012](specification.ja.md#spec-vsc-012)** 図にできない種類の本文は、誤りとはせず、情報として 1 つだけ知らせる。何も書いていない本文には何も出さない | [codeProblems](../../src/application/code-problems.ts) | [UT-PROBLEMS](test-spec.ja.md#ut-problems) | ✅ |
| [REQ-VSC-04](requirements-spec.ja.md#vsc) | <a id="spec-vsc-014"></a>**[SPEC-VSC-014](specification.ja.md#spec-vsc-014)** Markdown の mermaid のブロックの上に「図エディタで開く」を出し、押すとそのブロックの図を右に開く | [mermaidBlocks](../../src/application/markdown-block.ts)<br>[blockText](../../src/application/markdown-block.ts)<br>[blockLenses](../../src/vscode/extension.ts) | [ST-VSCODE-24](test-spec.ja.md#st-vscode-24)<br>[UT-MDBLOCK](test-spec.ja.md#ut-mdblock) | ✅ |
| [REQ-VSC-04](requirements-spec.ja.md#vsc) | <a id="spec-vsc-015"></a>**[SPEC-VSC-015](specification.ja.md#spec-vsc-015)** 図を変えると、そのブロックの中だけを、字下げを保って書き換える。前後の文章やほかのブロックは変わらない | [outerEdits](../../src/application/markdown-block.ts)<br>[blockDocument](../../src/application/markdown-link.ts) | [ST-VSCODE-24](test-spec.ja.md#st-vscode-24)<br>[UT-MDEDIT](test-spec.ja.md#ut-mdedit)<br>[UT-MDLINK](test-spec.ja.md#ut-mdlink) | ✅ |
| [REQ-VSC-04](requirements-spec.ja.md#vsc) | <a id="spec-vsc-016"></a>**[SPEC-VSC-016](specification.ja.md#spec-vsc-016)** 前に行が増えても、同じブロックを追いかける。ブロックが消えたら、書き換えずに理由を出す | [trackLine](../../src/application/markdown-block.ts)<br>[blockDocument](../../src/application/markdown-link.ts) | [ST-VSCODE-25](test-spec.ja.md#st-vscode-25)<br>[ST-VSCODE-26](test-spec.ja.md#st-vscode-26)<br>[UT-MDLINK](test-spec.ja.md#ut-mdlink)<br>[UT-MDTRACK](test-spec.ja.md#ut-mdtrack) | ✅ |
| [REQ-VSC-04](requirements-spec.ja.md#vsc) | <a id="spec-vsc-017"></a>**[SPEC-VSC-017](specification.ja.md#spec-vsc-017)** 元に戻す・保存は、Markdown の文書のものを使う | [outerEdits](../../src/application/markdown-block.ts)<br>[blockDocument](../../src/application/markdown-link.ts) | [ST-VSCODE-24](test-spec.ja.md#st-vscode-24)<br>[ST-VSCODE-25](test-spec.ja.md#st-vscode-25)<br>[UT-MDLINK](test-spec.ja.md#ut-mdlink) | ✅ |
| [REQ-VSC-05](requirements-spec.ja.md#vsc) | <a id="spec-vsc-018"></a>**[SPEC-VSC-018](specification.ja.md#spec-vsc-018)** 図で選ぶと、VS Code のエディタでコードを強調する。Markdown では、選んだブロックの中だけに付ける。図を閉じるか、開き直すと消す | [outerRanges](../../src/application/markdown-block.ts)<br>[rangesFor](../../src/application/source-document.ts)<br>[codeHighlighter](../../src/vscode/highlight.ts) | [ST-VSCODE-34](test-spec.ja.md#st-vscode-34)<br>[ST-VSCODE-35](test-spec.ja.md#st-vscode-35) | ✅ |
| [REQ-VSC-05](requirements-spec.ja.md#vsc) | <a id="spec-vsc-019"></a>**[SPEC-VSC-019](specification.ja.md#spec-vsc-019)** VS Code のエディタでカーソルを動かすと、その所の要素を図で示す。Markdown では、開いているブロックの中にカーソルがあるときだけにする。図からの書き換えで動いたカーソルは、数えない | [isMovedInCode](../../src/application/document-link.ts)<br>[offsetOf](../../src/application/document-link.ts)<br>[innerOffset](../../src/application/markdown-block.ts)<br>[](../../src/vscode/extension.ts) | [ST-VSCODE-37](test-spec.ja.md#st-vscode-37)<br>[ST-VSCODE-38](test-spec.ja.md#st-vscode-38)<br>[ST-VSCODE-40](test-spec.ja.md#st-vscode-40) | ✅ |
| [REQ-VSC-06](requirements-spec.ja.md#vsc) | <a id="spec-vsc-020"></a>**[SPEC-VSC-020](specification.ja.md#spec-vsc-020)** コマンド「新しいブレストの面」で、flowchart TD だけの新しい文書を図で開く。ファイルは作らない。コマンドの名前は表示言語に合わせる。開き終わったら、クリックしなくても図でキーが効く | [openNewBoard](../../src/vscode/extension.ts) | [ST-VSCODE-68](test-spec.ja.md#st-vscode-68)<br>[ST-VSCODE-69](test-spec.ja.md#st-vscode-69)<br>[ST-VSCODE-71](test-spec.ja.md#st-vscode-71) | ✅ |
| [REQ-VSC-06](requirements-spec.ja.md#vsc) | <a id="spec-vsc-021"></a>**[SPEC-VSC-021](specification.ja.md#spec-vsc-021)** 面を保存すると保存先を選べ、やめても書いたものは残る。.mmd で保存した後は、コードと図を並べて出し、古いタブを残さない | [boardKeeper](../../src/vscode/extension.ts) | [ST-VSCODE-68](test-spec.ja.md#st-vscode-68)<br>[ST-VSCODE-69](test-spec.ja.md#st-vscode-69)<br>[ST-VSCODE-70](test-spec.ja.md#st-vscode-70) | ✅ |
| [REQ-VSC-07](requirements-spec.ja.md#vsc) | <a id="spec-vsc-022"></a>**[SPEC-VSC-022](specification.ja.md#spec-vsc-022)** 設定 canvextMermaid.alignDecisions をオンにすると、分岐の線を角に揃える。はじめはオフ。変えると、開いている図にもすぐ反映する | [viewSettings](../../src/vscode/extension.ts) | [ST-VSCODE-73](test-spec.ja.md#st-vscode-73)<br>[ST-VSCODE-74](test-spec.ja.md#st-vscode-74)<br>[UT-VIEWSETTINGS](test-spec.ja.md#ut-viewsettings) | ✅ |
| [REQ-VSC-07](requirements-spec.ja.md#vsc) | <a id="spec-vsc-023"></a>**[SPEC-VSC-023](specification.ja.md#spec-vsc-023)** 図の上の「分岐を角に揃える」で、設定 canvextMermaid.alignDecisions を切り替える。ワークスペースに設定があればそれを、なければ利用者の設定を書き換える。書けなければ理由を出し、図をもとに戻す | [view](../../src/ui/EmbeddedApp.tsx)<br>[saveViewSettings](../../src/vscode/extension.ts) | [ST-VSCODE-74](test-spec.ja.md#st-vscode-74) | ✅ |
| [REQ-VSC-07](requirements-spec.ja.md#vsc) | <a id="spec-vsc-024"></a>**[SPEC-VSC-024](specification.ja.md#spec-vsc-024)** 設定 canvextMermaid.alignToFlow をオンにすると、線を流れに揃える。はじめはオフ。分岐の設定と同じく、図の上の「流れに揃える」でも切り替えられる | [viewSettings](../../src/vscode/extension.ts)<br>[saveViewSettings](../../src/vscode/extension.ts) | [ST-VSCODE-75](test-spec.ja.md#st-vscode-75) | ✅ |
| [REQ-VSC-07](requirements-spec.ja.md#vsc) | <a id="spec-vsc-026"></a>**[SPEC-VSC-026](specification.ja.md#spec-vsc-026)** 設定 canvextMermaid.lineJumps をオンにすると、交わる線を飛び越えさせる。はじめはオフ。分岐の設定と同じく、図の上の「線のジャンプ」でも切り替えられる | [saveViewSettings](../../src/vscode/extension.ts) | [ST-VSCODE-78](test-spec.ja.md#st-vscode-78) | ✅ |

### STATE — 状態遷移図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-001"></a>**[SPEC-STATE-001](specification.ja.md#spec-state-001)** stateDiagram か stateDiagram-v2 で始まる本文から、状態と矢印と、矢印の文字を読み取る | [parseStateDiagram](../../src/adapters/state-parser.ts) | [IT-STREAD](test-spec.ja.md#it-stread)<br>[ST-STATE-01](test-spec.ja.md#st-state-01)<br>[ST-VSCODE-15](test-spec.ja.md#st-vscode-15) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-002"></a>**[SPEC-STATE-002](specification.ja.md#spec-state-002)** 開始・終了・分岐（choice）・分割と合流（fork・join）を、それぞれの形で表示する | [parseStateDiagram](../../src/adapters/state-parser.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-STREAD](test-spec.ja.md#it-stread)<br>[ST-STATE-01](test-spec.ja.md#st-state-01)<br>[ST-STATE-06](test-spec.ja.md#st-state-06) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-003"></a>**[SPEC-STATE-003](specification.ja.md#spec-state-003)** 図から状態を足し、つなぎ、状態と矢印の文字を変えられる | [encodeStateLabel](../../src/domain/label.ts)<br>[planStateEdit](../../src/domain/state-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-STEDIT](test-spec.ja.md#it-stedit)<br>[ST-STATE-02](test-spec.ja.md#st-state-02)<br>[ST-STATE-04](test-spec.ja.md#st-state-04)<br>[ST-VSCODE-15](test-spec.ja.md#st-vscode-15) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-004"></a>**[SPEC-STATE-004](specification.ja.md#spec-state-004)** 選んだ状態を、ボタンで開始と終了につなげる | [planStateEdit](../../src/domain/state-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-STATE-03](test-spec.ja.md#st-state-03) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-009"></a>**[SPEC-STATE-009](specification.ja.md#spec-state-009)** 枠の中の状態を選ぶと、その枠の開始と終了にもボタンでつなげる。矢印は枠の中に書く | [frameMarks](../../src/domain/state-edit.ts)<br>[planStateEdit](../../src/domain/state-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-STATE-07](test-spec.ja.md#st-state-07) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-005"></a>**[SPEC-STATE-005](specification.ja.md#spec-state-005)** 状態を消すと、つながる矢印とメモも消す。矢印を消しても、両端の状態は残す | [planStateEdit](../../src/domain/state-edit.ts) | [IT-STDELETE](test-spec.ja.md#it-stdelete)<br>[ST-STATE-04](test-spec.ja.md#st-state-04) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-008"></a>**[SPEC-STATE-008](specification.ja.md#spec-state-008)** 本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [ST-STATE-06](test-spec.ja.md#st-state-06) | ✅ |
| [REQ-STATE-02](requirements-spec.ja.md#state) | <a id="spec-state-006"></a>**[SPEC-STATE-006](specification.ja.md#spec-state-006)** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedStateEdit](../../src/application/state-edit-check.ts)<br>[planStateEdit](../../src/domain/state-edit.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-STANY](test-spec.ja.md#it-stany)<br>[IT-STDELETE](test-spec.ja.md#it-stdelete)<br>[IT-STEDIT](test-spec.ja.md#it-stedit)<br>[ST-STATE-05](test-spec.ja.md#st-state-05) | ✅ |
| [REQ-STATE-02](requirements-spec.ja.md#state) | <a id="spec-state-007"></a>**[SPEC-STATE-007](specification.ja.md#spec-state-007)** 履歴の状態など、まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [ST-STATE-05](test-spec.ja.md#st-state-05) | ✅ |

### SEQ — シーケンス図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-001"></a>**[SPEC-SEQ-001](specification.ja.md#spec-seq-001)** sequenceDiagram で始まる本文から、参加者とメッセージを、枠の中も含めて本文の順に読み取る | [parseSequenceDiagram](../../src/adapters/sequence-parser.ts) | [IT-SQREAD](test-spec.ja.md#it-sqread)<br>[ST-SEQ-01](test-spec.ja.md#st-seq-01)<br>[ST-VSCODE-16](test-spec.ja.md#st-vscode-16) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-002"></a>**[SPEC-SEQ-002](specification.ja.md#spec-seq-002)** 参加者を左から、メッセージを上から順に、文字が重ならないように並べて表示する | [actorPath](../../src/application/geometry.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQREAD](test-spec.ja.md#it-sqread)<br>[ST-SEQ-01](test-spec.ja.md#st-seq-01)<br>[ST-SEQ-06](test-spec.ja.md#st-seq-06)<br>[UT-SQLAYOUT](test-spec.ja.md#ut-sqlayout) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-003"></a>**[SPEC-SEQ-003](specification.ja.md#spec-seq-003)** 図から参加者とメッセージを足し、名前と文字を変えられる | [encodeSequenceLabel](../../src/domain/label.ts)<br>[planSequenceEdit](../../src/domain/sequence-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQEDIT](test-spec.ja.md#it-sqedit)<br>[ST-SEQ-02](test-spec.ja.md#st-seq-02)<br>[ST-SEQ-04](test-spec.ja.md#st-seq-04)<br>[ST-VSCODE-16](test-spec.ja.md#st-vscode-16) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-004"></a>**[SPEC-SEQ-004](specification.ja.md#spec-seq-004)** 図からメッセージの上下の順番と、参加者の左右の順番を変えられる | [planSequenceEdit](../../src/domain/sequence-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQMOVE](test-spec.ja.md#it-sqmove)<br>[ST-SEQ-03](test-spec.ja.md#st-seq-03) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-005"></a>**[SPEC-SEQ-005](specification.ja.md#spec-seq-005)** 参加者を消すと、そのメッセージも消す。メッセージを消しても、参加者とその並びは残す | [planSequenceEdit](../../src/domain/sequence-edit.ts) | [IT-SQDELETE](test-spec.ja.md#it-sqdelete)<br>[ST-SEQ-04](test-spec.ja.md#st-seq-04) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-008"></a>**[SPEC-SEQ-008](specification.ja.md#spec-seq-008)** 本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [ST-SEQ-06](test-spec.ja.md#st-seq-06) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-009"></a>**[SPEC-SEQ-009](specification.ja.md#spec-seq-009)** autonumber で付けたメッセージの番号を、Mermaid と同じ数え方で、線の始まりに表示する | [readStatements](../../src/adapters/sequence-parser.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[numberFont](../../src/application/sequence-number.ts) | [IT-SQNUM](test-spec.ja.md#it-sqnum)<br>[ST-SEQ-07](test-spec.ja.md#st-seq-07)<br>[UT-SQNUM](test-spec.ja.md#ut-sqnum) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-010"></a>**[SPEC-SEQ-010](specification.ja.md#spec-seq-010)** 活性を、縦の線の上の帯として、Mermaid と同じ重ね方で表示し、矢印を帯の縁につなぐ | [layoutSequence](../../src/application/sequence-layout.ts)<br>[barsIn](../../src/domain/activation.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQACT](test-spec.ja.md#it-sqact)<br>[ST-SEQ-08](test-spec.ja.md#st-seq-08)<br>[UT-SQACT](test-spec.ja.md#ut-sqact) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-011"></a>**[SPEC-SEQ-011](specification.ja.md#spec-seq-011)** 図からメッセージに、活性の始まりと終わりを付け外しできる。始まりを外すと、組になる終わりも、`-` でも `deactivate` の行でも、1 回の操作で外す。始まる前に終わる活性ができるなら、理由を出す | [setActivation](../../src/domain/sequence-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQACT](test-spec.ja.md#it-sqact)<br>[ST-SEQ-08](test-spec.ja.md#st-seq-08)<br>[ST-SEQ-26](test-spec.ja.md#st-seq-26) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-012"></a>**[SPEC-SEQ-012](specification.ja.md#spec-seq-012)** alt や loop などの枠を、中のメッセージと関係する参加者を囲み、種類・条件・区切りを付けて表示する。入れ子の内側ほど小さくし、rect は背景の色で表示する | [CUT](../../src/application/sequence-frame-shape.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQFRAME](test-spec.ja.md#it-sqframe)<br>[ST-SEQ-09](test-spec.ja.md#st-seq-09)<br>[UT-SQFRAME](test-spec.ja.md#ut-sqframe) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-013"></a>**[SPEC-SEQ-013](specification.ja.md#spec-seq-013)** 図で選んだメッセージを alt・opt・loop で囲める。区切りを足し、条件の文字を変え、中身を残して枠や区切りだけを外せる | [planFrameEdit](../../src/domain/sequence-frame.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQWRAP](test-spec.ja.md#it-sqwrap)<br>[ST-SEQ-09](test-spec.ja.md#st-seq-09) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-014"></a>**[SPEC-SEQ-014](specification.ja.md#spec-seq-014)** 参加者の箱・人・データベースと活性の帯を、画面・SVG・PNG で、すべて同じ標準の色にする。並べ替えや入れ子でも変えない。Mermaid には、参加者の色の書き方がない | [toSvg](../../src/application/diagram-svg.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[ShapeNodeView](../../src/ui/Diagram.tsx)<br>[LifelinesView](../../src/ui/Diagram.tsx) | [IT-COLORPLAIN](test-spec.ja.md#it-colorplain)<br>[ST-EXPORT-08](test-spec.ja.md#st-export-08)<br>[ST-SEQ-10](test-spec.ja.md#st-seq-10)<br>[ST-VSCODE-31](test-spec.ja.md#st-vscode-31)<br>[UT-SQCOLOR](test-spec.ja.md#ut-sqcolor) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-015"></a>**[SPEC-SEQ-015](specification.ja.md#spec-seq-015)** 実線と破線、->>・-x・-) の先と、先のない線を、図と SVG・PNG で描き分ける。自分へのメッセージも同じ | [](../../src/application/route-path.ts) | [ST-SEQ-13](test-spec.ja.md#st-seq-13)<br>[ST-SEQ-15](test-spec.ja.md#st-seq-15) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-016"></a>**[SPEC-SEQ-016](specification.ja.md#spec-seq-016)** メッセージを 1 つ選ぶと、今の種類を示す欄が出て、->>、-->>、->、-->、-x、--x、-)、--) に変えられる。送り手と受け手、文字、順番、活性の + と -、番号、枠を保つ | [planMessageArrow](../../src/domain/message-arrow.ts)<br>[MessageTools](../../src/ui/MessageTools.tsx) | [ST-SEQ-14](test-spec.ja.md#st-seq-14)<br>[ST-SEQ-15](test-spec.ja.md#st-seq-15)<br>[ST-VSCODE-45](test-spec.ja.md#st-vscode-45) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-017"></a>**[SPEC-SEQ-017](specification.ja.md#spec-seq-017)** 題を図の上に表示する。box は、はじめの参加者から終わりの参加者までを囲み、見出しと色を付けて表示する。SVG・PNG も同じ | [toSvg](../../src/application/diagram-svg.ts)<br>[LifelinesView](../../src/ui/Diagram.tsx) | [IT-SQBOXREAD](test-spec.ja.md#it-sqboxread)<br>[ST-SEQ-16](test-spec.ja.md#st-seq-16)<br>[ST-SEQ-17](test-spec.ja.md#st-seq-17)<br>[UT-SQBOX](test-spec.ja.md#ut-sqbox) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-018"></a>**[SPEC-SEQ-018](specification.ja.md#spec-seq-018)** 題を足し、ダブルクリックで変え、消せる | [removeTitles](../../src/domain/sequence-box.ts) | [IT-SQTITLE](test-spec.ja.md#it-sqtitle)<br>[ST-SEQ-16](test-spec.ja.md#st-seq-16)<br>[ST-VSCODE-46](test-spec.ja.md#st-vscode-46) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-019"></a>**[SPEC-SEQ-019](specification.ja.md#spec-seq-019)** となり合った参加者を選んで box で囲める。見出しを変えられ、参加者・メッセージ・活性・メモを残して、囲みだけを外せる | [planBox](../../src/domain/sequence-box.ts) | [IT-SQBOX](test-spec.ja.md#it-sqbox)<br>[ST-SEQ-17](test-spec.ja.md#st-seq-17)<br>[ST-VSCODE-46](test-spec.ja.md#st-vscode-46) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-020"></a>**[SPEC-SEQ-020](specification.ja.md#spec-seq-020)** 途中で現れる参加者を囲みに入れる、離れた参加者やすでに囲まれた参加者を囲むなど、囲みの境目を壊す編集は、理由を出して断る | [planBox](../../src/domain/sequence-box.ts) | [IT-SQBOXEDGE](test-spec.ja.md#it-sqboxedge)<br>[ST-SEQ-18](test-spec.ja.md#st-seq-18) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-021"></a>**[SPEC-SEQ-021](specification.ja.md#spec-seq-021)** ライフラインのどの高さからでも、別の参加者のライフラインか箱まで引いて、メッセージを足せる。引いている間は、その高さに横の線が出て、受け取る参加者に印が付く。Escape を押すか何もない所で離すと、何も変えない。ライフラインに重なるメッセージ・文字・メモは、そのまま選べる | [LifelineView](../../src/ui/Diagram.tsx)<br>[MessageLine](../../src/ui/MessageLine.tsx) | [ST-SEQ-19](test-spec.ja.md#st-seq-19)<br>[ST-SEQ-20](test-spec.ja.md#st-seq-20)<br>[ST-SEQ-21](test-spec.ja.md#st-seq-21)<br>[ST-VSCODE-61](test-spec.ja.md#st-vscode-61) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-022"></a>**[SPEC-SEQ-022](specification.ja.md#spec-seq-022)** ライフラインから引いたメッセージは、枠の中も含めて、引き始めた高さに合う順番に足す。参加者の並び、ほかのメッセージ、枠、メモ、活性を保つ。保てないときは理由を出す | [messagePlaceAt](../../src/application/sequence-layout.ts)<br>[insertMessage](../../src/domain/sequence-edit.ts) | [IT-SQINSERT](test-spec.ja.md#it-sqinsert)<br>[ST-SEQ-19](test-spec.ja.md#st-seq-19)<br>[ST-VSCODE-61](test-spec.ja.md#st-vscode-61)<br>[UT-SQPLACE](test-spec.ja.md#ut-sqplace) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-023"></a>**[SPEC-SEQ-023](specification.ja.md#spec-seq-023)** 参加者をドラッグして、囲みの中で入れ替え、囲みに入れ、外へ出し、別の囲みへ移し、囲みを越えて動かせる。離すと入る囲みに印を出し、Escape でやめられる。ボタンでも、境目を 1 段ずつ越えられる。ほかの参加者・囲み・メッセージは変わらない | [stepParticipant](../../src/domain/sequence-box.ts)<br>[planBoxMove](../../src/domain/sequence-box.ts)<br>[participantDrop](../../src/ui/Diagram.tsx)<br>[isDragCancelled](../../src/ui/Diagram.tsx) | [IT-SQBOXMOVE](test-spec.ja.md#it-sqboxmove)<br>[ST-SEQ-18](test-spec.ja.md#st-seq-18)<br>[ST-SEQ-22](test-spec.ja.md#st-seq-22)<br>[ST-SEQ-23](test-spec.ja.md#st-seq-23)<br>[ST-SEQ-24](test-spec.ja.md#st-seq-24)<br>[ST-VSCODE-63](test-spec.ja.md#st-vscode-63) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-024"></a>**[SPEC-SEQ-024](specification.ja.md#spec-seq-024)** 同じライフラインの上を引くと、上の高さに、自分へのメッセージと、間のメッセージを囲んで下の高さで終わる活性を、1 回の操作で足す。そこがその参加者の活性の途中なら、その上に重ねる。引いている間は、足されるものが見える。短く動かしただけのときと Escape では、何も変えない。別の活性と途中で重なるか、枠の境目をまたぐなら、理由を出す | [selfPull](../../src/application/sequence-layout.ts)<br>[pulledEnd](../../src/domain/sequence-edit.ts)<br>[LifelineView](../../src/ui/Diagram.tsx)<br>[pullOnSelf](../../src/ui/Diagram.tsx)<br>[MessageLine](../../src/ui/MessageLine.tsx) | [IT-SQSELF](test-spec.ja.md#it-sqself)<br>[ST-SEQ-25](test-spec.ja.md#st-seq-25)<br>[ST-SEQ-26](test-spec.ja.md#st-seq-26)<br>[ST-SEQ-27](test-spec.ja.md#st-seq-27)<br>[ST-VSCODE-72](test-spec.ja.md#st-vscode-72)<br>[UT-SQSELF](test-spec.ja.md#ut-sqself) | ✅ |
| [REQ-SEQ-02](requirements-spec.ja.md#seq) | <a id="spec-seq-006"></a>**[SPEC-SEQ-006](specification.ja.md#spec-seq-006)** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedSequenceEdit](../../src/application/sequence-edit-check.ts)<br>[planSequenceEdit](../../src/domain/sequence-edit.ts)<br>[planFrameEdit](../../src/domain/sequence-frame.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-SQACT](test-spec.ja.md#it-sqact)<br>[IT-SQANY](test-spec.ja.md#it-sqany)<br>[IT-SQARROW](test-spec.ja.md#it-sqarrow)<br>[IT-SQDELETE](test-spec.ja.md#it-sqdelete)<br>[IT-SQEDIT](test-spec.ja.md#it-sqedit)<br>[IT-SQINSERT](test-spec.ja.md#it-sqinsert)<br>[IT-SQMOVE](test-spec.ja.md#it-sqmove)<br>[IT-SQSELF](test-spec.ja.md#it-sqself)<br>[IT-SQWRAP](test-spec.ja.md#it-sqwrap)<br>[ST-SEQ-05](test-spec.ja.md#st-seq-05) | ✅ |
| [REQ-SEQ-02](requirements-spec.ja.md#seq) | <a id="spec-seq-007"></a>**[SPEC-SEQ-007](specification.ja.md#spec-seq-007)** 途中で現れる参加者など、そのまま表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [ST-SEQ-05](test-spec.ja.md#st-seq-05) | ✅ |

### CLASS — クラス図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-001"></a>**[SPEC-CLASS-001](specification.ja.md#spec-class-001)** クラスの名前・種類・型引数・属性・操作を、区切りのある箱に並べて表示する | [parseClassDiagram](../../src/adapters/class-parser.ts)<br>[classRows](../../src/application/class-box.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLREAD](test-spec.ja.md#it-clread)<br>[ST-CLASS-01](test-spec.ja.md#st-class-01)<br>[UT-CLBOX](test-spec.ja.md#ut-clbox) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-002"></a>**[SPEC-CLASS-002](specification.ja.md#spec-class-002)** 線を、種類ごとの先の形・多重度・文字と一緒に表示し、namespace を枠で表示する | [parseClassDiagram](../../src/adapters/class-parser.ts)<br>[mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[endMarks](../../src/application/route-path.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLLAYOUT](test-spec.ja.md#it-cllayout)<br>[IT-CLREAD](test-spec.ja.md#it-clread)<br>[ST-CLASS-01](test-spec.ja.md#st-class-01)<br>[UT-CLMARK](test-spec.ja.md#ut-clmark) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-003"></a>**[SPEC-CLASS-003](specification.ja.md#spec-class-003)** 図からクラスを足し、つなぎ、表示名を変えられる | [planClassEdit](../../src/domain/class-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLEDIT](test-spec.ja.md#it-cledit)<br>[ST-CLASS-02](test-spec.ja.md#st-class-02)<br>[ST-CLASS-07](test-spec.ja.md#st-class-07) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-004"></a>**[SPEC-CLASS-004](specification.ja.md#spec-class-004)** 線の文字・種類・向きを変えられる | [relationOf](../../src/domain/class-edit.ts)<br>[planClassEdit](../../src/domain/class-edit.ts)<br>[encodeRelationLabel](../../src/domain/label.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLEDIT](test-spec.ja.md#it-cledit)<br>[ST-CLASS-03](test-spec.ja.md#st-class-03) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-005"></a>**[SPEC-CLASS-005](specification.ja.md#spec-class-005)** クラスを消すと、つながる線とメモ、空になった namespace も消す。線を消しても、両端のクラスは残す | [planClassEdit](../../src/domain/class-edit.ts) | [IT-CLREMOVE](test-spec.ja.md#it-clremove)<br>[ST-CLASS-04](test-spec.ja.md#st-class-04) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-008"></a>**[SPEC-CLASS-008](specification.ja.md#spec-class-008)** 画像に書き出せ、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [ST-CLASS-06](test-spec.ja.md#st-class-06)<br>[ST-CLASS-15](test-spec.ja.md#st-class-15)<br>[UT-CLSVG](test-spec.ja.md#ut-clsvg) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-009"></a>**[SPEC-CLASS-009](specification.ja.md#spec-class-009)** 属性と操作を、図から足し、変え、消せる。書いてある場所（class A { … } の中か A : …）で直す | [linesIn](../../src/adapters/class-parser.ts)<br>[isExpectedClassEdit](../../src/application/class-edit-check.ts)<br>[addedMemberId](../../src/application/class-edit-check.ts)<br>[planClassEdit](../../src/domain/class-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLMEMBER](test-spec.ja.md#it-clmember)<br>[ST-CLASS-08](test-spec.ja.md#st-class-08) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-010"></a>**[SPEC-CLASS-010](specification.ja.md#spec-class-010)** 属性と操作の公開範囲（+・-・#・~）、抽象（*）、静的（$）と、同じ種類の中の並び順を変えられる | [isExpectedClassEdit](../../src/application/class-edit-check.ts)<br>[planClassEdit](../../src/domain/class-edit.ts)<br>[memberMarks](../../src/domain/class-member.ts)<br>[withVisibility](../../src/domain/class-member.ts)<br>[withClassifier](../../src/domain/class-member.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-CLASS-09](test-spec.ja.md#st-class-09)<br>[UT-CLVIS](test-spec.ja.md#ut-clvis) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-011"></a>**[SPEC-CLASS-011](specification.ja.md#spec-class-011)** クラスの種類（<<interface>>）と型引数（A~T~）、線の両端の多重度を、図から付け、変え、外せる | [annotationsIn](../../src/adapters/class-parser.ts)<br>[isExpectedClassEdit](../../src/application/class-edit-check.ts)<br>[ClassRowsView](../../src/ui/Diagram.tsx) | [IT-CLDECOR](test-spec.ja.md#it-cldecor)<br>[ST-CLASS-10](test-spec.ja.md#st-class-10)<br>[ST-CLASS-11](test-spec.ja.md#st-class-11)<br>[ST-CLASS-12](test-spec.ja.md#st-class-12) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-012"></a>**[SPEC-CLASS-012](specification.ja.md#spec-class-012)** 選んだクラスを新しい namespace で囲め、今ある namespace へ入れ、外へ出せる。namespace の中にクラスを足せる。線・メモ・属性と操作は残る | [planNamespaceEdit](../../src/domain/namespace-edit.ts)<br>[FrameChoice](../../src/ui/FrameChoice.tsx) | [IT-CLNS](test-spec.ja.md#it-clns)<br>[ST-CLASS-13](test-spec.ja.md#st-class-13)<br>[ST-CLASS-14](test-spec.ja.md#st-class-14)<br>[ST-CLASS-15](test-spec.ja.md#st-class-15)<br>[ST-VSCODE-47](test-spec.ja.md#st-vscode-47) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-013"></a>**[SPEC-CLASS-013](specification.ja.md#spec-class-013)** namespace の表示名を変えられ、クラス・線・メモを残して枠だけを外せる | [planNamespaceEdit](../../src/domain/namespace-edit.ts) | [IT-CLNSFRAME](test-spec.ja.md#it-clnsframe)<br>[ST-CLASS-13](test-spec.ja.md#st-class-13)<br>[ST-VSCODE-47](test-spec.ja.md#st-vscode-47) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-014"></a>**[SPEC-CLASS-014](specification.ja.md#spec-class-014)** 中の namespace がほかと同じ名前になるときと、中のクラスがほかの namespace にも書いてあるときは、枠を外さずに理由を出す | [planNamespaceEdit](../../src/domain/namespace-edit.ts) | [IT-CLNSNAME](test-spec.ja.md#it-clnsname)<br>[ST-CLASS-14](test-spec.ja.md#st-class-14) | ✅ |
| [REQ-CLASS-02](requirements-spec.ja.md#class) | <a id="spec-class-006"></a>**[SPEC-CLASS-006](specification.ja.md#spec-class-006)** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedClassEdit](../../src/application/class-edit-check.ts)<br>[planClassEdit](../../src/domain/class-edit.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-CLANY](test-spec.ja.md#it-clany)<br>[IT-CLREFUSE](test-spec.ja.md#it-clrefuse)<br>[ST-CLASS-05](test-spec.ja.md#st-class-05) | ✅ |
| [REQ-CLASS-02](requirements-spec.ja.md#class) | <a id="spec-class-007"></a>**[SPEC-CLASS-007](specification.ja.md#spec-class-007)** () で書いたインターフェースなど、まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [IT-CLHIDE](test-spec.ja.md#it-clhide) | ✅ |

### ER — ER 図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-001"></a>**[SPEC-ER-001](specification.ja.md#spec-er-001)** エンティティを、属性の表（型・名前・キー・説明）と一緒に表示する | [parseErDiagram](../../src/adapters/er-parser.ts)<br>[entityCells](../../src/application/entity-box.ts) | [IT-ERREAD](test-spec.ja.md#it-erread)<br>[ST-ER-01](test-spec.ja.md#st-er-01)<br>[UT-ERBOX](test-spec.ja.md#ut-erbox)<br>[UT-ERSVG](test-spec.ja.md#ut-ersvg) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-002"></a>**[SPEC-ER-002](specification.ja.md#spec-er-002)** 関係の線を、両端の数の記号・実線か点線・文字と一緒に表示し、subgraph を枠で表示する | [parseErDiagram](../../src/adapters/er-parser.ts)<br>[endMarks](../../src/application/route-path.ts) | [IT-ERREAD](test-spec.ja.md#it-erread)<br>[ST-ER-01](test-spec.ja.md#st-er-01)<br>[UT-ERSVG](test-spec.ja.md#ut-ersvg) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-003"></a>**[SPEC-ER-003](specification.ja.md#spec-er-003)** 図からエンティティを足し、つなぎ、表示名を変えられる | [planErEdit](../../src/domain/er-edit.ts) | [IT-EREDIT](test-spec.ja.md#it-eredit)<br>[ST-ER-02](test-spec.ja.md#st-er-02)<br>[ST-ER-06](test-spec.ja.md#st-er-06) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-004"></a>**[SPEC-ER-004](specification.ja.md#spec-er-004)** 関係の文字・両端の数・実線か点線かを変えられる | [erLine](../../src/domain/er-edit.ts)<br>[planErEdit](../../src/domain/er-edit.ts) | [IT-EREDIT](test-spec.ja.md#it-eredit)<br>[ST-ER-03](test-spec.ja.md#st-er-03) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-005"></a>**[SPEC-ER-005](specification.ja.md#spec-er-005)** エンティティを消すと、つながる線と、空になった subgraph も消す。線を消しても、両端のエンティティは残す | [planErEdit](../../src/domain/er-edit.ts) | [IT-ERREMOVE](test-spec.ja.md#it-erremove)<br>[ST-ER-04](test-spec.ja.md#st-er-04) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-009"></a>**[SPEC-ER-009](specification.ja.md#spec-er-009)** エンティティに属性を足し、行をダブルクリックして型・名前・キー・説明を変えられる | [addAttribute](../../src/domain/er-edit.ts)<br>[attributeEdit](../../src/domain/er-edit.ts)<br>[EntityRowsView](../../src/ui/Diagram.tsx) | [IT-ERATTR](test-spec.ja.md#it-erattr)<br>[ST-ER-07](test-spec.ja.md#st-er-07)<br>[ST-ER-08](test-spec.ja.md#st-er-08)<br>[ST-VSCODE-30](test-spec.ja.md#st-vscode-30) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-010"></a>**[SPEC-ER-010](specification.ja.md#spec-er-010)** エンティティ・コメント・関係を保ったまま、属性行を並べ替えたり選んだ行を消したりできる | [addAttribute](../../src/domain/er-edit.ts)<br>[attributeEdit](../../src/domain/er-edit.ts)<br>[EntityRowsView](../../src/ui/Diagram.tsx) | [IT-ERATTR](test-spec.ja.md#it-erattr)<br>[ST-ER-07](test-spec.ja.md#st-er-07) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-008"></a>**[SPEC-ER-008](specification.ja.md#spec-er-008)** 画像に書き出せ、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [ST-ER-05](test-spec.ja.md#st-er-05)<br>[UT-ERSVG](test-spec.ja.md#ut-ersvg) | ✅ |
| [REQ-ER-02](requirements-spec.ja.md#er) | <a id="spec-er-006"></a>**[SPEC-ER-006](specification.ja.md#spec-er-006)** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedErEdit](../../src/application/er-edit-check.ts)<br>[attributeEdit](../../src/domain/er-edit.ts)<br>[planErEdit](../../src/domain/er-edit.ts) | [IT-ERANY](test-spec.ja.md#it-erany)<br>[IT-ERATTR](test-spec.ja.md#it-erattr)<br>[IT-ERREFUSE](test-spec.ja.md#it-errefuse)<br>[ST-ER-07](test-spec.ja.md#st-er-07)<br>[ST-ER-08](test-spec.ja.md#st-er-08)<br>[ST-VSCODE-30](test-spec.ja.md#st-vscode-30) | ✅ |
| [REQ-ER-02](requirements-spec.ja.md#er) | <a id="spec-er-007"></a>**[SPEC-ER-007](specification.ja.md#spec-er-007)** まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [IT-ERHIDE](test-spec.ja.md#it-erhide) | ✅ |

### MIND — マインドマップ

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-001"></a>**[SPEC-MIND-001](specification.ja.md#spec-mind-001)** 根と枝を、本物の Mermaid と同じく根を真ん中に両側へ広げて、形（四角・角丸・丸）と一緒に表示する | [engine](../../src/adapters/mermaid-layout.ts)<br>[parseMindmapDiagram](../../src/adapters/mindmap-parser.ts)<br>[shownLabel](../../src/ui/measure.ts) | [IT-MMREAD](test-spec.ja.md#it-mmread)<br>[ST-MIND-01](test-spec.ja.md#st-mind-01) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-002"></a>**[SPEC-MIND-002](specification.ja.md#spec-mind-002)** 選んだ枝の下に子を、同じ段にとなりの枝を足せる。何もなければ、根を足せる | [branchIdsAfter](../../src/application/mindmap-edit-check.ts)<br>[branchText](../../src/domain/mindmap-edit.ts)<br>[planMindmapEdit](../../src/domain/mindmap-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx)<br>[onAddBranch](../../src/ui/use-diagram.ts) | [IT-MMADD](test-spec.ja.md#it-mmadd)<br>[IT-MMIDS](test-spec.ja.md#it-mmids)<br>[ST-MIND-02](test-spec.ja.md#st-mind-02)<br>[ST-MIND-03](test-spec.ja.md#st-mind-03)<br>[ST-MIND-21](test-spec.ja.md#st-mind-21) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-003"></a>**[SPEC-MIND-003](specification.ja.md#spec-mind-003)** 枝の文字を変えられる | [branchText](../../src/domain/mindmap-edit.ts)<br>[planMindmapEdit](../../src/domain/mindmap-edit.ts) | [IT-MMRENAME](test-spec.ja.md#it-mmrename)<br>[ST-MIND-04](test-spec.ja.md#st-mind-04) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-004"></a>**[SPEC-MIND-004](specification.ja.md#spec-mind-004)** 枝を、別の枝の上で離すか、その枝から線を引くと、下の枝と一緒にその下へ移せる。根は移せず、自分の下へも移せない | [planMindmapEdit](../../src/domain/mindmap-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-MMMOVE](test-spec.ja.md#it-mmmove)<br>[ST-MIND-05](test-spec.ja.md#st-mind-05)<br>[ST-MIND-09](test-spec.ja.md#st-mind-09) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-009"></a>**[SPEC-MIND-009](specification.ja.md#spec-mind-009)** 枝から線を引いて何もない所で離すと、その枝の最後の子として新しい枝を足し、すぐ名前を入力できる | [useSprouting](../../src/ui/BranchLine.tsx)<br>[sprouts](../../src/ui/Diagram.tsx) | [ST-MIND-08](test-spec.ja.md#st-mind-08)<br>[ST-VSCODE-56](test-spec.ja.md#st-vscode-56) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-010"></a>**[SPEC-MIND-010](specification.ja.md#spec-mind-010)** 線を引いている間、離すと枝が足される所では、線の先に新しい枝の形を出す。わずかに引いただけのとき、Escape でやめたとき、もとの枝やボタンの上で離したときは、何も足さず、何も移さない | [useSprouting](../../src/ui/BranchLine.tsx)<br>[BranchLine](../../src/ui/BranchLine.tsx)<br>[sprouts](../../src/ui/Diagram.tsx) | [ST-MIND-09](test-spec.ja.md#st-mind-09)<br>[ST-MIND-10](test-spec.ja.md#st-mind-10) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-011"></a>**[SPEC-MIND-011](specification.ja.md#spec-mind-011)** 親と子など、選んだ 2 つの枝の場所を入れ替えられる。文字・形・アイコン・クラスは枝と一緒に移り、下の枝はもとの場所に残る。入れ替えた後も、2 つを選んだままにする | [planMindmapEdit](../../src/domain/mindmap-edit.ts)<br>[onSwapBranches](../../src/ui/use-diagram.ts) | [IT-MMSWAP](test-spec.ja.md#it-mmswap)<br>[ST-MIND-11](test-spec.ja.md#st-mind-11)<br>[ST-MIND-12](test-spec.ja.md#st-mind-12)<br>[ST-MIND-22](test-spec.ja.md#st-mind-22)<br>[ST-VSCODE-57](test-spec.ja.md#st-vscode-57) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-005"></a>**[SPEC-MIND-005](specification.ja.md#spec-mind-005)** 枝を消すと、下の枝も消える。根は消せない | [planMindmapEdit](../../src/domain/mindmap-edit.ts) | [IT-MMREMOVE](test-spec.ja.md#it-mmremove)<br>[ST-MIND-06](test-spec.ja.md#st-mind-06) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-008"></a>**[SPEC-MIND-008](specification.ja.md#spec-mind-008)** 画像に書き出せ、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [ST-MIND-07](test-spec.ja.md#st-mind-07) | ✅ |
| [REQ-MIND-02](requirements-spec.ja.md#mind) | <a id="spec-mind-006"></a>**[SPEC-MIND-006](specification.ja.md#spec-mind-006)** 書いてある字下げの幅と文字を保つ。書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedMindmapEdit](../../src/application/mindmap-edit-check.ts)<br>[planMindmapEdit](../../src/domain/mindmap-edit.ts) | [IT-MMADD](test-spec.ja.md#it-mmadd)<br>[IT-MMANY](test-spec.ja.md#it-mmany)<br>[IT-MMMOVE](test-spec.ja.md#it-mmmove)<br>[IT-MMREMOVE](test-spec.ja.md#it-mmremove)<br>[IT-MMRENAME](test-spec.ja.md#it-mmrename)<br>[IT-MMSWAP](test-spec.ja.md#it-mmswap)<br>[ST-MIND-02](test-spec.ja.md#st-mind-02)<br>[ST-MIND-08](test-spec.ja.md#st-mind-08) | ✅ |
| [REQ-MIND-02](requirements-spec.ja.md#mind) | <a id="spec-mind-007"></a>**[SPEC-MIND-007](specification.ja.md#spec-mind-007)** アイコンや、雲・爆発・六角形の形など、まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [IT-MMHIDE](test-spec.ja.md#it-mmhide)<br>[ST-MIND-01](test-spec.ja.md#st-mind-01) | ✅ |
| [REQ-MIND-03](requirements-spec.ja.md#mind) | <a id="spec-mind-012"></a>**[SPEC-MIND-012](specification.ja.md#spec-mind-012)** 下に枝のある枝のボタンで、下の枝をすべて隠し、もう一度押すと元に戻せる。閉じた枝には隠れている数を出す。残りの枝と表示は動かさない。本文と、元に戻すの履歴は変わらない | [foldBranches](../../src/domain/mindmap-fold.ts)<br>[FoldButton](../../src/ui/Diagram.tsx)<br>[](../../src/ui/use-diagram.ts)<br>[arrange](../../src/ui/use-diagram.ts) | [IT-MMFOLD](test-spec.ja.md#it-mmfold)<br>[IT-MMFOLDANY](test-spec.ja.md#it-mmfoldany)<br>[IT-MMFOLDNO](test-spec.ja.md#it-mmfoldno)<br>[ST-MIND-13](test-spec.ja.md#st-mind-13)<br>[ST-MIND-18](test-spec.ja.md#st-mind-18)<br>[ST-VSCODE-60](test-spec.ja.md#st-vscode-60) | ✅ |
| [REQ-MIND-03](requirements-spec.ja.md#mind) | <a id="spec-mind-016"></a>**[SPEC-MIND-016](specification.ja.md#spec-mind-016)** 閉じた枝の下に場所が空いている間は、その場所を詰めて図を中央に寄せるボタンを出す。詰めた枝を開くと、また場所を空ける | [](../../src/domain/mindmap-fold.ts)<br>[onPack](../../src/ui/use-diagram.ts)<br>[arrange](../../src/ui/use-diagram.ts) | [IT-MMFOLDPACK](test-spec.ja.md#it-mmfoldpack)<br>[ST-MIND-20](test-spec.ja.md#st-mind-20) | ✅ |
| [REQ-MIND-03](requirements-spec.ja.md#mind) | <a id="spec-mind-013"></a>**[SPEC-MIND-013](specification.ja.md#spec-mind-013)** 閉じた枝を移す・消すと、隠れている枝も一緒に移る・消える。図から文字を変えても閉じたままで、その下に枝を足すか移すと開く | [branchIdsAfter](../../src/application/mindmap-edit-check.ts)<br>[openAbove](../../src/domain/mindmap-fold.ts)<br>[sameBranches](../../src/domain/mindmap-fold.ts)<br>[editBranches](../../src/ui/use-diagram.ts) | [IT-MMFOLDOPEN](test-spec.ja.md#it-mmfoldopen)<br>[IT-MMIDS](test-spec.ja.md#it-mmids)<br>[ST-MIND-14](test-spec.ja.md#st-mind-14)<br>[ST-MIND-15](test-spec.ja.md#st-mind-15)<br>[ST-MIND-21](test-spec.ja.md#st-mind-21)<br>[ST-VSCODE-60](test-spec.ja.md#st-vscode-60) | ✅ |
| [REQ-MIND-03](requirements-spec.ja.md#mind) | <a id="spec-mind-014"></a>**[SPEC-MIND-014](specification.ja.md#spec-mind-014)** 検索では隠れている枝も見つけ、見に行く枝が隠れていれば、その上の枝を開く | [openAbove](../../src/domain/mindmap-fold.ts)<br>[show](../../src/ui/Diagram.tsx) | [IT-MMFOLDOPEN](test-spec.ja.md#it-mmfoldopen)<br>[ST-MIND-16](test-spec.ja.md#st-mind-16) | ✅ |
| [REQ-MIND-03](requirements-spec.ja.md#mind) | <a id="spec-mind-015"></a>**[SPEC-MIND-015](specification.ja.md#spec-mind-015)** 見えている配置の画像は閉じたまま書き出し、本物の Mermaid で描く画像にはすべての枝を出す | [visiblePart](../../src/ui/use-diagram.ts) | [ST-MIND-17](test-spec.ja.md#st-mind-17)<br>[ST-MIND-19](test-spec.ja.md#st-mind-19) | ✅ |

### BLOCK — ブロック図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-001"></a>**[SPEC-BLOCK-001](specification.ja.md#spec-block-001)** 列数・箱の幅・空き（space）の数に従い、箱と入れ子のブロックを記述順に並べる | [parseBlockDiagram](../../src/adapters/block-parser.ts)<br>[layoutBlocks](../../src/application/block-layout.ts) | [IT-BLOCKREAD](test-spec.ja.md#it-blockread)<br>[ST-BLOCK-01](test-spec.ja.md#st-block-01)<br>[ST-VSCODE-27](test-spec.ja.md#st-vscode-27) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-002"></a>**[SPEC-BLOCK-002](specification.ja.md#spec-block-002)** 四角・角丸・ひし形・丸・円柱と、実線・点線の矢印や線とその文字を表示する | [parseBlockDiagram](../../src/adapters/block-parser.ts)<br>[layoutBlocks](../../src/application/block-layout.ts) | [IT-BLOCKREAD](test-spec.ja.md#it-blockread)<br>[ST-BLOCK-01](test-spec.ja.md#st-block-01) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-003"></a>**[SPEC-BLOCK-003](specification.ja.md#spec-block-003)** 箱を足してつなぎ、箱と線の文字や枠の題を変え、箱や線を消せる | [planBlockEdit](../../src/domain/block-edit.ts) | [IT-BLOCKEDIT](test-spec.ja.md#it-blockedit)<br>[ST-BLOCK-02](test-spec.ja.md#st-block-02)<br>[ST-BLOCK-04](test-spec.ja.md#st-block-04)<br>[ST-VSCODE-27](test-spec.ja.md#st-vscode-27) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-004"></a>**[SPEC-BLOCK-004](specification.ja.md#spec-block-004)** 箱を隣の箱や空きと入れ替え、幅を列単位で変更できる | [planBlockEdit](../../src/domain/block-edit.ts)<br>[selectedBlock](../../src/ui/Diagram.tsx) | [IT-BLOCKEDIT](test-spec.ja.md#it-blockedit)<br>[ST-BLOCK-01](test-spec.ja.md#st-block-01)<br>[ST-VSCODE-27](test-spec.ja.md#st-vscode-27) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-005"></a>**[SPEC-BLOCK-005](specification.ja.md#spec-block-005)** 外側と入れ子の列数を個別に変更できる | [planBlockEdit](../../src/domain/block-edit.ts)<br>[selectedBlock](../../src/ui/Diagram.tsx) | [IT-BLOCKEDIT](test-spec.ja.md#it-blockedit)<br>[ST-BLOCK-01](test-spec.ja.md#st-block-01) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-008"></a>**[SPEC-BLOCK-008](specification.ja.md#spec-block-008)** SVG と PNG に書き出し、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [ST-BLOCK-03](test-spec.ja.md#st-block-03)<br>[ST-BLOCK-05](test-spec.ja.md#st-block-05) | ✅ |
| [REQ-BLOCK-02](requirements-spec.ja.md#block) | <a id="spec-block-006"></a>**[SPEC-BLOCK-006](specification.ja.md#spec-block-006)** 操作した箇所だけを書き換えて読み直す。安全に変更できない場合は本文を保ち、理由を示す | [isExpectedBlockEdit](../../src/application/block-edit-check.ts)<br>[planBlockEdit](../../src/domain/block-edit.ts) | [IT-BLOCKEDIT](test-spec.ja.md#it-blockedit)<br>[ST-BLOCK-02](test-spec.ja.md#st-block-02)<br>[ST-BLOCK-04](test-spec.ja.md#st-block-04)<br>[ST-VSCODE-27](test-spec.ja.md#st-vscode-27) | ✅ |
| [REQ-BLOCK-02](requirements-spec.ja.md#block) | <a id="spec-block-007"></a>**[SPEC-BLOCK-007](specification.ja.md#spec-block-007)** 未対応の形・線・Markdown の装飾があれば知らせる | [](../../src/application/diagram-view.ts) | [IT-BLOCKREAD](test-spec.ja.md#it-blockread)<br>[ST-BLOCK-02](test-spec.ja.md#st-block-02) | ✅ |

### GANTT — ガントチャート

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-001"></a>**[SPEC-GANTT-001](specification.ja.md#spec-gantt-001)** 日付の目盛り・区分・タスクの棒・区切りの点を、本物の Mermaid と同じ日付で表示する | [parseGanttDiagram](../../src/adapters/gantt-parser.ts)<br>[layoutGantt](../../src/application/gantt-layout.ts)<br>[ChartView](../../src/ui/GanttViews.tsx)<br>[TaskView](../../src/ui/GanttViews.tsx) | [IT-GALAYOUT](test-spec.ja.md#it-galayout)<br>[IT-GAREAD](test-spec.ja.md#it-garead)<br>[ST-GANTT-01](test-spec.ja.md#st-gantt-01) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-002"></a>**[SPEC-GANTT-002](specification.ja.md#spec-gantt-002)** done・active・crit を付けたタスクを見分けられる | [parseGanttDiagram](../../src/adapters/gantt-parser.ts)<br>[barLook](../../src/application/gantt-shape.ts)<br>[TaskView](../../src/ui/GanttViews.tsx) | [IT-GAREAD](test-spec.ja.md#it-garead)<br>[ST-GANTT-01](test-spec.ja.md#st-gantt-01)<br>[ST-GANTT-11](test-spec.ja.md#st-gantt-11) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-010"></a>**[SPEC-GANTT-010](specification.ja.md#spec-gantt-010)** タスクを選ぶと done・active・crit が付いているかが分かり、状態ごとに付け外しできる。ほかの印・ID・日付・長さ・依存関係を保ち、同じ印を重ねて書かない | [isExpectedGanttEdit](../../src/application/gantt-edit-check.ts)<br>[planGanttEdit](../../src/domain/gantt-edit.ts)<br>[GanttTools](../../src/ui/GanttTools.tsx) | [IT-GASTATE](test-spec.ja.md#it-gastate)<br>[ST-GANTT-11](test-spec.ja.md#st-gantt-11)<br>[ST-GANTT-12](test-spec.ja.md#st-gantt-12)<br>[ST-VSCODE-50](test-spec.ja.md#st-vscode-50) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-003"></a>**[SPEC-GANTT-003](specification.ja.md#spec-gantt-003)** タスクを足し、名前を変え、消し、上下に動かせる。ほかのタスクや click が指しているタスクは消せない | [planGanttEdit](../../src/domain/gantt-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx)<br>[taskRows](../../src/ui/use-diagram.ts) | [IT-GATASK](test-spec.ja.md#it-gatask)<br>[ST-GANTT-05](test-spec.ja.md#st-gantt-05)<br>[ST-GANTT-06](test-spec.ja.md#st-gantt-06)<br>[ST-GANTT-07](test-spec.ja.md#st-gantt-07) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-004"></a>**[SPEC-GANTT-004](specification.ja.md#spec-gantt-004)** 棒を引くと始まりが、右の端を引くと長さが変わる。after で決めた始まりと、until で決めた終わりは引けない | [moveTime](../../src/application/gantt-layout.ts)<br>[planGanttEdit](../../src/domain/gantt-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx)<br>[TaskView](../../src/ui/GanttViews.tsx) | [IT-GADATE](test-spec.ja.md#it-gadate)<br>[ST-GANTT-02](test-spec.ja.md#st-gantt-02)<br>[ST-GANTT-03](test-spec.ja.md#st-gantt-03)<br>[ST-GANTT-04](test-spec.ja.md#st-gantt-04) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-005"></a>**[SPEC-GANTT-005](specification.ja.md#spec-gantt-005)** after で始まりを決めたタスクは、前のタスクに合わせて動く | [parseGanttDiagram](../../src/adapters/gantt-parser.ts) | [IT-GAREAD](test-spec.ja.md#it-garead)<br>[ST-GANTT-02](test-spec.ja.md#st-gantt-02) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-009"></a>**[SPEC-GANTT-009](specification.ja.md#spec-gantt-009)** 欄の幅に合わせて並べ、狭い欄でも文字の大きさを保つ。目盛りの文字は重ならず、書き出す画像は欄の幅によらない | [layoutGantt](../../src/application/gantt-layout.ts) | [ST-GANTT-10](test-spec.ja.md#st-gantt-10) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-008"></a>**[SPEC-GANTT-008](specification.ja.md#spec-gantt-008)** 画像に書き出せ、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [IT-GADRAW](test-spec.ja.md#it-gadraw)<br>[ST-GANTT-08](test-spec.ja.md#st-gantt-08)<br>[ST-GANTT-09](test-spec.ja.md#st-gantt-09)<br>[ST-GANTT-11](test-spec.ja.md#st-gantt-11) | ✅ |
| [REQ-GANTT-02](requirements-spec.ja.md#gantt) | <a id="spec-gantt-006"></a>**[SPEC-GANTT-006](specification.ja.md#spec-gantt-006)** 書いてある日付の書式と長さの単位を保つ。書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedGanttEdit](../../src/application/gantt-edit-check.ts)<br>[planGanttEdit](../../src/domain/gantt-edit.ts) | [IT-GADATE](test-spec.ja.md#it-gadate)<br>[IT-GAPROP](test-spec.ja.md#it-gaprop)<br>[IT-GASTATE](test-spec.ja.md#it-gastate)<br>[ST-GANTT-03](test-spec.ja.md#st-gantt-03) | ✅ |
| [REQ-GANTT-02](requirements-spec.ja.md#gantt) | <a id="spec-gantt-007"></a>**[SPEC-GANTT-007](specification.ja.md#spec-gantt-007)** リンクや詰めた表示など、まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [IT-GANOTE](test-spec.ja.md#it-ganote)<br>[ST-GANTT-01](test-spec.ja.md#st-gantt-01) | ✅ |

### LANG — 表示する言語

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-LANG-01](requirements-spec.ja.md#lang) | <a id="spec-lang-001"></a>**[SPEC-LANG-001](specification.ja.md#spec-lang-001)** 表示言語が日本語なら日本語、それ以外なら英語で、ボタン・知らせ・足す文字を出す。VS Code では VS Code の、ブラウザ版ではブラウザの言語に合わせる | [languageOf](../../src/domain/text.ts)<br>[useSay](../../src/ui/language.ts) | [ST-LANG-01](test-spec.ja.md#st-lang-01)<br>[ST-LANG-02](test-spec.ja.md#st-lang-02)<br>[ST-LANG-03](test-spec.ja.md#st-lang-03)<br>[ST-VSCODE-17](test-spec.ja.md#st-vscode-17)<br>[ST-VSCODE-71](test-spec.ja.md#st-vscode-71)<br>[UT-LANG](test-spec.ja.md#ut-lang) | ✅ |
| [REQ-LANG-01](requirements-spec.ja.md#lang) | <a id="spec-lang-002"></a>**[SPEC-LANG-002](specification.ja.md#spec-lang-002)** 読み上げと、吹き出しの文字も、同じ言語で出す | [useSay](../../src/ui/language.ts) | [ST-LANG-01](test-spec.ja.md#st-lang-01) | ✅ |
| [REQ-LANG-01](requirements-spec.ja.md#lang) | <a id="spec-lang-003"></a>**[SPEC-LANG-003](specification.ja.md#spec-lang-003)** 画面に出す文字の片方の言語を書き忘れたら、検査を失敗させる | [text](../../src/domain/text.ts) | [SA-TEXT](test-spec.ja.md#sa-text) | ✅ |
| [REQ-LANG-02](requirements-spec.ja.md#lang) | <a id="spec-lang-004"></a>**[SPEC-LANG-004](specification.ja.md#spec-lang-004)** 文書のサイトは英語で開き、どのページにも、もう一方の言語の同じページへのリンクがある | [layout](../../spec/tools/pages.ts) | [UT-PAGELANG](test-spec.ja.md#ut-pagelang) | ✅ |
| [REQ-LANG-02](requirements-spec.ja.md#lang) | <a id="spec-lang-005"></a>**[SPEC-LANG-005](specification.ja.md#spec-lang-005)** 要求・仕様・テストの名前と、手で書く文書の、片方の言語が欠けていたら、つながりの検査を失敗させる | [findMissingWords](../../spec/tools/languages.ts)<br>[translateTests](../../spec/tools/languages.ts)<br>[findShapeDifference](../../spec/tools/languages.ts) | [UT-WORDS](test-spec.ja.md#ut-words) | ✅ |

### C4 — C4 コンテナ図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-001"></a>**[SPEC-C4-001](specification.ja.md#spec-c4-001)** 人・システム・コンテナ・データベース・キューに名前・種類・技術・説明を表示する | [parseContainer](../../src/adapters/c4-parser.ts)<br>[c4Caption](../../src/application/c4-caption.ts) | [IT-CONTAINERREAD](test-spec.ja.md#it-containerread)<br>[ST-CONTAINER-01](test-spec.ja.md#st-container-01) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-002"></a>**[SPEC-C4-002](specification.ja.md#spec-c4-002)** 境界の枠で所属する要素を囲み、関係（Rel）の線・文字・技術を表示する | [parseContainer](../../src/adapters/c4-parser.ts)<br>[c4Caption](../../src/application/c4-caption.ts) | [IT-CONTAINERREAD](test-spec.ja.md#it-containerread)<br>[ST-CONTAINER-01](test-spec.ja.md#st-container-01) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-003"></a>**[SPEC-C4-003](specification.ja.md#spec-c4-003)** 境界の内外に要素を足し、つなぎ、要素や関係を消せる | [planC4Edit](../../src/domain/c4-edit.ts) | [IT-CONTAINEREDIT](test-spec.ja.md#it-containeredit)<br>[ST-CONTAINER-02](test-spec.ja.md#st-container-02) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-004"></a>**[SPEC-C4-004](specification.ja.md#spec-c4-004)** 要素の名前・技術・説明を変え、省かれた技術や説明も足せる | [planC4Edit](../../src/domain/c4-edit.ts) | [IT-CONTAINEREDIT](test-spec.ja.md#it-containeredit)<br>[ST-CONTAINER-01](test-spec.ja.md#st-container-01)<br>[ST-VSCODE-29](test-spec.ja.md#st-vscode-29) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-005"></a>**[SPEC-C4-005](specification.ja.md#spec-c4-005)** 関係の技術を保ったまま選んだ線の文字を変えられる | [planC4Edit](../../src/domain/c4-edit.ts) | [IT-CONTAINEREDIT](test-spec.ja.md#it-containeredit)<br>[ST-CONTAINER-01](test-spec.ja.md#st-container-01) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-006"></a>**[SPEC-C4-006](specification.ja.md#spec-c4-006)** ほかの引数・空白・コメント・改行を保ち、安全に書き換えられないときは本文を変えず理由を示す | [isExpectedC4Edit](../../src/application/c4-edit-check.ts)<br>[planC4Edit](../../src/domain/c4-edit.ts) | [IT-CONTAINERALL](test-spec.ja.md#it-containerall)<br>[IT-CONTAINEREDIT](test-spec.ja.md#it-containeredit)<br>[IT-CONTAINERNAME](test-spec.ja.md#it-containername)<br>[IT-CONTAINERUNWRAP](test-spec.ja.md#it-containerunwrap)<br>[IT-CONTAINERWRAP](test-spec.ja.md#it-containerwrap)<br>[ST-CONTAINER-02](test-spec.ja.md#st-container-02)<br>[ST-CONTAINER-03](test-spec.ja.md#st-container-03)<br>[ST-CONTAINER-06](test-spec.ja.md#st-container-06)<br>[ST-VSCODE-29](test-spec.ja.md#st-vscode-29)<br>[ST-VSCODE-49](test-spec.ja.md#st-vscode-49) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-007"></a>**[SPEC-C4-007](specification.ja.md#spec-c4-007)** 図に反映しない線の色・配置の指定や追加の欄、正確に表示できない関係を知らせる | [parseContainer](../../src/adapters/c4-parser.ts) | [IT-COLORKINDNOTE](test-spec.ja.md#it-colorkindnote)<br>[IT-CONTAINERREAD](test-spec.ja.md#it-containerread)<br>[ST-CONTAINER-03](test-spec.ja.md#st-container-03) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-008"></a>**[SPEC-C4-008](specification.ja.md#spec-c4-008)** SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[c4Caption](../../src/application/c4-caption.ts) | [IT-CONTAINERREAD](test-spec.ja.md#it-containerread)<br>[ST-CONTAINER-04](test-spec.ja.md#st-container-04)<br>[ST-CONTAINER-05](test-spec.ja.md#st-container-05) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-009"></a>**[SPEC-C4-009](specification.ja.md#spec-c4-009)** 同じ境界にある要素を選び、新しい境界で囲んで名前を付けられる。境界の名前と種類（Boundary・Enterprise_Boundary・System_Boundary・Container_Boundary）を変えられる | [parseContainer](../../src/adapters/c4-parser.ts)<br>[isExpectedC4Edit](../../src/application/c4-edit-check.ts)<br>[planC4Boundary](../../src/domain/c4-boundary-edit.ts)<br>[C4BoundaryTools](../../src/ui/C4BoundaryTools.tsx) | [IT-CONTAINERALL](test-spec.ja.md#it-containerall)<br>[IT-CONTAINERNAME](test-spec.ja.md#it-containername)<br>[IT-CONTAINERWRAP](test-spec.ja.md#it-containerwrap)<br>[ST-CONTAINER-06](test-spec.ja.md#st-container-06)<br>[ST-CONTAINER-07](test-spec.ja.md#st-container-07)<br>[ST-VSCODE-49](test-spec.ja.md#st-vscode-49) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-010"></a>**[SPEC-C4-010](specification.ja.md#spec-c4-010)** 境界だけを外し、中の要素・関係・コメントを残せる。別名がぶつかるときと、境界を指す関係や色の指定があるときは、行を示して断る | [parseContainer](../../src/adapters/c4-parser.ts)<br>[isExpectedC4Edit](../../src/application/c4-edit-check.ts)<br>[planC4Boundary](../../src/domain/c4-boundary-edit.ts) | [IT-CONTAINERALL](test-spec.ja.md#it-containerall)<br>[IT-CONTAINERUNWRAP](test-spec.ja.md#it-containerunwrap)<br>[IT-CONTAINERWRAP](test-spec.ja.md#it-containerwrap)<br>[ST-CONTAINER-06](test-spec.ja.md#st-container-06)<br>[ST-CONTAINER-07](test-spec.ja.md#st-container-07) | ✅ |

### GROUP — フローチャートと状態遷移図の枠

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-001"></a>**[SPEC-GROUP-001](specification.ja.md#spec-group-001)** 枠を選んでいるときは、ノードや状態をその枠の中に足す | [addInside](../../src/domain/group-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-GROUP](test-spec.ja.md#it-group)<br>[ST-GROUP-01](test-spec.ja.md#st-group-01)<br>[ST-GROUP-02](test-spec.ja.md#st-group-02) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-002"></a>**[SPEC-GROUP-002](specification.ja.md#spec-group-002)** 選んだノードや状態を、いくつでも、新しい枠で囲める。枠の中でも同じように囲める | [planGroupEdit](../../src/domain/group-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-GROUP](test-spec.ja.md#it-group)<br>[ST-GROUP-01](test-spec.ja.md#st-group-01)<br>[ST-GROUP-02](test-spec.ja.md#st-group-02)<br>[ST-RANGE-02](test-spec.ja.md#st-range-02)<br>[ST-VSCODE-66](test-spec.ja.md#st-vscode-66) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-003"></a>**[SPEC-GROUP-003](specification.ja.md#spec-group-003)** 枠だけを外せる。中身は残る | [planGroupEdit](../../src/domain/group-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-GROUP](test-spec.ja.md#it-group)<br>[ST-GROUP-01](test-spec.ja.md#st-group-01) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-004"></a>**[SPEC-GROUP-004](specification.ja.md#spec-group-004)** 枠の題を、図から変えられる | [planGroupEdit](../../src/domain/group-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-GROUP](test-spec.ja.md#it-group)<br>[ST-GROUP-01](test-spec.ja.md#st-group-01) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-009"></a>**[SPEC-GROUP-009](specification.ja.md#spec-group-009)** 状態遷移図で、状態を今ある枠の上へドラッグして離すと、その枠の中に入れる。ドラッグ中は、離すと入るいちばん内側の枠を示し、Escape でやめられる | [planFrameMove](../../src/domain/frame-place.ts)<br>[isDragCancelled](../../src/ui/Diagram.tsx) | [IT-FRAMEPLACE](test-spec.ja.md#it-frameplace)<br>[IT-FRAMEPLACENO](test-spec.ja.md#it-frameplaceno)<br>[ST-GROUP-07](test-spec.ja.md#st-group-07)<br>[ST-GROUP-09](test-spec.ja.md#st-group-09)<br>[ST-VSCODE-58](test-spec.ja.md#st-vscode-58) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-010"></a>**[SPEC-GROUP-010](specification.ja.md#spec-group-010)** 状態遷移図で、枠の中の状態を、ドラッグで別の枠へ移し、枠の外へも出せる。文字・矢印・メモ・色は変わらない | [planFrameMove](../../src/domain/frame-place.ts) | [IT-FRAMEPLACE](test-spec.ja.md#it-frameplace)<br>[ST-GROUP-08](test-spec.ja.md#st-group-08) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-011"></a>**[SPEC-GROUP-011](specification.ja.md#spec-group-011)** 状態遷移図で、枠の題をドラッグすると、枠を中身ごと別の枠へ入れ、入っている枠の外へも出せる。自分とその中の枠には入らない | [liftFrame](../../src/application/placement.ts)<br>[planFrameNest](../../src/domain/frame-place.ts)<br>[isDragCancelled](../../src/ui/Diagram.tsx) | [IT-FRAMENEST](test-spec.ja.md#it-framenest)<br>[IT-FRAMENESTNO](test-spec.ja.md#it-framenestno)<br>[ST-GROUP-10](test-spec.ja.md#st-group-10)<br>[ST-GROUP-11](test-spec.ja.md#st-group-11)<br>[ST-GROUP-12](test-spec.ja.md#st-group-12)<br>[ST-VSCODE-59](test-spec.ja.md#st-vscode-59)<br>[UT-LIFTFRAME](test-spec.ja.md#ut-liftframe) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-012"></a>**[SPEC-GROUP-012](specification.ja.md#spec-group-012)** フローチャートで、ノードを今ある枠の上へドラッグして離すと、その枠の中に入れ、枠の外で離すと外へ出す。ドラッグ中は入る枠を示し、Escape でやめられる。枠が重なる所では、いちばん内側の枠に入れる。ただし、中心が今の枠から出るまでは、ほかの枠へ移さない。位置を決めてあるノードには、離した位置を書く。ほかは自動で並べる | [liftNode](../../src/application/placement.ts)<br>[planNodePlace](../../src/domain/node-place.ts)<br>[keepsView](../../src/ui/Diagram.tsx)<br>[isDragCancelled](../../src/ui/Diagram.tsx)<br>[hasOpenFrames](../../src/ui/Diagram.tsx) | [IT-NODEPLACE](test-spec.ja.md#it-nodeplace)<br>[ST-NODEFRAME-01](test-spec.ja.md#st-nodeframe-01)<br>[ST-NODEFRAME-02](test-spec.ja.md#st-nodeframe-02)<br>[ST-NODEFRAME-03](test-spec.ja.md#st-nodeframe-03)<br>[ST-NODEFRAME-04](test-spec.ja.md#st-nodeframe-04)<br>[ST-NODEFRAME-06](test-spec.ja.md#st-nodeframe-06)<br>[ST-NODEFRAME-07](test-spec.ja.md#st-nodeframe-07)<br>[ST-NODEFRAME-08](test-spec.ja.md#st-nodeframe-08)<br>[ST-VSCODE-67](test-spec.ja.md#st-vscode-67) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-013"></a>**[SPEC-GROUP-013](specification.ja.md#spec-group-013)** ノードをほかの枠へ移しても、ID・文字・矢印と、関係のない文の順番は変わらない。別々の 2 つの枠に書かれていて所属を決められないときと、linkStyle の番号が別の矢印を指すようになるときは、理由を示して断る | [planNodePlace](../../src/domain/node-place.ts) | [IT-NODEPLACE](test-spec.ja.md#it-nodeplace)<br>[ST-NODEFRAME-01](test-spec.ja.md#st-nodeframe-01)<br>[ST-NODEFRAME-05](test-spec.ja.md#st-nodeframe-05)<br>[ST-VSCODE-67](test-spec.ja.md#st-vscode-67) | ✅ |
| [REQ-GROUP-02](requirements-spec.ja.md#group) | <a id="spec-group-005"></a>**[SPEC-GROUP-005](specification.ja.md#spec-group-005)** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedGroupEdit](../../src/application/group-edit-check.ts)<br>[planGroupEdit](../../src/domain/group-edit.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-FRAMENESTNO](test-spec.ja.md#it-framenestno)<br>[IT-FRAMEPLACENO](test-spec.ja.md#it-frameplaceno)<br>[IT-GROUPNO](test-spec.ja.md#it-groupno)<br>[ST-GROUP-03](test-spec.ja.md#st-group-03)<br>[ST-GROUP-09](test-spec.ja.md#st-group-09)<br>[ST-GROUP-12](test-spec.ja.md#st-group-12) | ✅ |
| [REQ-GROUP-03](requirements-spec.ja.md#group) | <a id="spec-group-006"></a>**[SPEC-GROUP-006](specification.ja.md#spec-group-006)** フローチャートで、枠の縁から別の枠かノードへ、またはノードから枠へ線を引くと、枠の ID を使った矢印でつなぐ。ID のない枠には、題を変えずに ID を書き足す | [nameEnds](../../src/domain/frame-connect.ts)<br>[FrameView](../../src/ui/Diagram.tsx) | [IT-FRAMEALL](test-spec.ja.md#it-frameall)<br>[IT-FRAMECONNECT](test-spec.ja.md#it-frameconnect)<br>[ST-GROUP-04](test-spec.ja.md#st-group-04)<br>[ST-GROUP-05](test-spec.ja.md#st-group-05)<br>[ST-GROUP-06](test-spec.ja.md#st-group-06)<br>[ST-GROUP-13](test-spec.ja.md#st-group-13)<br>[ST-VSCODE-51](test-spec.ja.md#st-vscode-51) | ✅ |
| [REQ-GROUP-03](requirements-spec.ja.md#group) | <a id="spec-group-007"></a>**[SPEC-GROUP-007](specification.ja.md#spec-group-007)** 枠につないだ矢印の文字を変え、線だけを消せる。枠と中身は残り、枠の ID だけの要らない行は残さない | [planRemoval](../../src/domain/remove.ts) | [IT-FRAMELINE](test-spec.ja.md#it-frameline)<br>[ST-GROUP-04](test-spec.ja.md#st-group-04) | ✅ |
| [REQ-GROUP-03](requirements-spec.ja.md#group) | <a id="spec-group-008"></a>**[SPEC-GROUP-008](specification.ja.md#spec-group-008)** どの枠を指すか決められないときと、枠とその中にあるものをつなごうとしたときは、書き換えずに理由を出す | [isExpectedConnection](../../src/application/connect-check.ts)<br>[nameEnds](../../src/domain/frame-connect.ts) | [IT-FRAMEALL](test-spec.ja.md#it-frameall)<br>[IT-FRAMEREFUSE](test-spec.ja.md#it-framerefuse)<br>[ST-GROUP-05](test-spec.ja.md#st-group-05)<br>[ST-GROUP-06](test-spec.ja.md#st-group-06) | ✅ |

### JOURNEY — ユーザージャーニー

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-001"></a>**[SPEC-JOURNEY-001](specification.ja.md#spec-journey-001)** 題・場面・作業・点数・関わる人を記述順に表示する | [parseJourneyDiagram](../../src/adapters/journey-parser.ts)<br>[layoutJourney](../../src/application/journey-layout.ts)<br>[JourneyView](../../src/ui/JourneyViews.tsx) | [IT-JOURNEYREAD](test-spec.ja.md#it-journeyread)<br>[ST-JOURNEY-01](test-spec.ja.md#st-journey-01) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-002"></a>**[SPEC-JOURNEY-002](specification.ja.md#spec-journey-002)** 同名の場面も別の帯に分け、点数が高いほど顔を上に置く | [layoutJourney](../../src/application/journey-layout.ts)<br>[JourneyView](../../src/ui/JourneyViews.tsx) | [IT-JOURNEYVIEW](test-spec.ja.md#it-journeyview)<br>[ST-JOURNEY-01](test-spec.ja.md#st-journey-01) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-003"></a>**[SPEC-JOURNEY-003](specification.ja.md#spec-journey-003)** 点数 3 の作業を足し、名前の変更・並べ替え・削除ができる | [planJourneyEdit](../../src/domain/journey-edit.ts)<br>[StepView](../../src/ui/JourneyViews.tsx) | [IT-JOURNEYEDIT](test-spec.ja.md#it-journeyedit)<br>[ST-JOURNEY-02](test-spec.ja.md#st-journey-02)<br>[ST-VSCODE-28](test-spec.ja.md#st-vscode-28) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-004"></a>**[SPEC-JOURNEY-004](specification.ja.md#spec-journey-004)** 選んだ作業の点数を 0 から 5 の整数に変えられる | [planJourneyEdit](../../src/domain/journey-edit.ts) | [IT-JOURNEYEDIT](test-spec.ja.md#it-journeyedit)<br>[ST-JOURNEY-01](test-spec.ja.md#st-journey-01)<br>[ST-VSCODE-28](test-spec.ja.md#st-vscode-28) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-005"></a>**[SPEC-JOURNEY-005](specification.ja.md#spec-journey-005)** 関わる人をカンマ区切りで変え、空にすると人の欄を外せる | [planJourneyEdit](../../src/domain/journey-edit.ts)<br>[StepView](../../src/ui/JourneyViews.tsx) | [IT-JOURNEYEDIT](test-spec.ja.md#it-journeyedit)<br>[ST-JOURNEY-01](test-spec.ja.md#st-journey-01) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-006"></a>**[SPEC-JOURNEY-006](specification.ja.md#spec-journey-006)** 操作した箇所以外の本文・コメント・改行を保つ。安全に変更できないときは本文を保って理由を示す | [isExpectedJourneyEdit](../../src/application/journey-edit-check.ts)<br>[planJourneyEdit](../../src/domain/journey-edit.ts) | [IT-JOURNEYEDIT](test-spec.ja.md#it-journeyedit)<br>[ST-JOURNEY-02](test-spec.ja.md#st-journey-02)<br>[ST-JOURNEY-03](test-spec.ja.md#st-journey-03)<br>[ST-VSCODE-28](test-spec.ja.md#st-vscode-28) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-007"></a>**[SPEC-JOURNEY-007](specification.ja.md#spec-journey-007)** 不正な点数、区切りが曖昧な欄や図に出ない読み上げ用の説明を知らせる | [parseJourneyDiagram](../../src/adapters/journey-parser.ts) | [IT-JOURNEYREAD](test-spec.ja.md#it-journeyread)<br>[ST-JOURNEY-03](test-spec.ja.md#st-journey-03) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-008"></a>**[SPEC-JOURNEY-008](specification.ja.md#spec-journey-008)** SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [IT-JOURNEYVIEW](test-spec.ja.md#it-journeyview)<br>[ST-JOURNEY-04](test-spec.ja.md#st-journey-04)<br>[ST-JOURNEY-05](test-spec.ja.md#st-journey-05) | ✅ |

### NOTE — メモ

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-001"></a>**[SPEC-NOTE-001](specification.ja.md#spec-note-001)** メモを、Mermaid と同じ置き場所と配色で出す。状態遷移図の長いメモは折り返す | [toNotes](../../src/adapters/class-parser.ts)<br>[mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[toNotes](../../src/adapters/state-parser.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-NOTE](test-spec.ja.md#it-note)<br>[IT-NOTEVIEW](test-spec.ja.md#it-noteview)<br>[ST-NOTE-01](test-spec.ja.md#st-note-01)<br>[ST-NOTE-02](test-spec.ja.md#st-note-02)<br>[ST-NOTE-03](test-spec.ja.md#st-note-03)<br>[UT-NOTEWRAP](test-spec.ja.md#ut-notewrap) | ✅ |
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-002"></a>**[SPEC-NOTE-002](specification.ja.md#spec-note-002)** 選んだ状態・クラス・参加者、選んだメッセージのすぐ下、クラス図の全体に、メモを足せる | [Diagram](../../src/ui/Diagram.tsx) | [IT-NOTEEDIT](test-spec.ja.md#it-noteedit)<br>[IT-NOTEPBT](test-spec.ja.md#it-notepbt)<br>[ST-NOTE-01](test-spec.ja.md#st-note-01)<br>[ST-NOTE-02](test-spec.ja.md#st-note-02)<br>[ST-NOTE-03](test-spec.ja.md#st-note-03) | ✅ |
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-003"></a>**[SPEC-NOTE-003](specification.ja.md#spec-note-003)** メモの文字を、図から変えられる。複数行で書いたメモは、その書き方のまま残す | [encodeStateNote](../../src/domain/label.ts)<br>[planNoteLabel](../../src/domain/note-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-NOTEEDIT](test-spec.ja.md#it-noteedit)<br>[IT-NOTEPBT](test-spec.ja.md#it-notepbt)<br>[ST-NOTE-01](test-spec.ja.md#st-note-01) | ✅ |
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-004"></a>**[SPEC-NOTE-004](specification.ja.md#spec-note-004)** メモだけを消せる。付いていた状態・クラス・参加者は残る | [Diagram](../../src/ui/Diagram.tsx) | [IT-NOTEEDIT](test-spec.ja.md#it-noteedit)<br>[IT-NOTEPBT](test-spec.ja.md#it-notepbt)<br>[ST-NOTE-01](test-spec.ja.md#st-note-01) | ✅ |
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-006"></a>**[SPEC-NOTE-006](specification.ja.md#spec-note-006)** 書き出す画像にも、メモを出す | [toSvg](../../src/application/diagram-svg.ts) | [IT-NOTEVIEW](test-spec.ja.md#it-noteview)<br>[ST-NOTE-03](test-spec.ja.md#st-note-03) | ✅ |
| [REQ-NOTE-02](requirements-spec.ja.md#note) | <a id="spec-note-005"></a>**[SPEC-NOTE-005](specification.ja.md#spec-note-005)** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedNotes](../../src/application/note-check.ts)<br>[planNoteLabel](../../src/domain/note-edit.ts) | [IT-NOTENO](test-spec.ja.md#it-noteno)<br>[IT-NOTEPBT](test-spec.ja.md#it-notepbt)<br>[ST-NOTE-04](test-spec.ja.md#st-note-04) | ✅ |

### REQUIREMENT — 要求図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-001"></a>**[SPEC-REQUIREMENT-001](specification.ja.md#spec-requirement-001)** 6 種類の要求と要素を区別し、ID・本文・リスク・検証方法・要素の種類・参照先を表示する | [parseRequirementDiagram](../../src/adapters/requirement-parser.ts)<br>[requirementRows](../../src/application/requirement-box.ts)<br>[RequirementRows](../../src/ui/RequirementRows.tsx) | [IT-REQREAD](test-spec.ja.md#it-reqread)<br>[ST-REQ-01](test-spec.ja.md#st-req-01) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-002"></a>**[SPEC-REQUIREMENT-002](specification.ja.md#spec-requirement-002)** 7 種類の関係を、名前と向きを付けて表示する。contains は始まりに丸と十字の付いた実線、ほかは点線の矢印にする | [parseRequirementDiagram](../../src/adapters/requirement-parser.ts)<br>[endMarks](../../src/application/route-path.ts) | [IT-REQREAD](test-spec.ja.md#it-reqread)<br>[ST-REQ-01](test-spec.ja.md#st-req-01) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-003"></a>**[SPEC-REQUIREMENT-003](specification.ja.md#spec-requirement-003)** 要求と要素を足し、名前を変え、消せる。名前を変えると、関係や色の指定の名前も変える。使われている名前は断る | [planRequirementEdit](../../src/domain/requirement-edit.ts) | [IT-REQNAME](test-spec.ja.md#it-reqname)<br>[ST-REQ-02](test-spec.ja.md#st-req-02)<br>[ST-REQ-04](test-spec.ja.md#st-req-04)<br>[ST-VSCODE-48](test-spec.ja.md#st-vscode-48) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-004"></a>**[SPEC-REQUIREMENT-004](specification.ja.md#spec-requirement-004)** 要求の種類を変え、それぞれの項目を書き、消せる | [planRequirementEdit](../../src/domain/requirement-edit.ts)<br>[RequirementRows](../../src/ui/RequirementRows.tsx)<br>[RequirementTools](../../src/ui/RequirementTools.tsx) | [IT-REQFIELD](test-spec.ja.md#it-reqfield)<br>[ST-REQ-03](test-spec.ja.md#st-req-03)<br>[ST-VSCODE-48](test-spec.ja.md#st-vscode-48) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-005"></a>**[SPEC-REQUIREMENT-005](specification.ja.md#spec-requirement-005)** 要求や要素をつなぎ、関係の種類を変え、向きを逆にし、消せる | [planRequirementEdit](../../src/domain/requirement-edit.ts)<br>[RequirementTools](../../src/ui/RequirementTools.tsx) | [IT-REQLINE](test-spec.ja.md#it-reqline)<br>[IT-REQRENDER](test-spec.ja.md#it-reqrender)<br>[ST-REQ-02](test-spec.ja.md#st-req-02)<br>[ST-VSCODE-48](test-spec.ja.md#st-vscode-48) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-006"></a>**[SPEC-REQUIREMENT-006](specification.ja.md#spec-requirement-006)** ほかの本文・コメント・改行を保つ。色の指定や、図に出ていない関係、別の定義が残るものを消すときは、対象と行を示して断る | [isExpectedRequirementEdit](../../src/application/requirement-edit-check.ts)<br>[planRequirementEdit](../../src/domain/requirement-edit.ts) | [IT-REQALL](test-spec.ja.md#it-reqall)<br>[IT-REQFIELD](test-spec.ja.md#it-reqfield)<br>[IT-REQLINE](test-spec.ja.md#it-reqline)<br>[IT-REQNAME](test-spec.ja.md#it-reqname)<br>[ST-REQ-02](test-spec.ja.md#st-req-02)<br>[ST-REQ-03](test-spec.ja.md#st-req-03)<br>[ST-REQ-04](test-spec.ja.md#st-req-04)<br>[ST-VSCODE-48](test-spec.ja.md#st-vscode-48) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-007"></a>**[SPEC-REQUIREMENT-007](specification.ja.md#spec-requirement-007)** Markdown の飾り、読み上げ用の説明など、図に出ない指定を知らせ、本文に残す | [parseRequirementDiagram](../../src/adapters/requirement-parser.ts) | [IT-REQREAD](test-spec.ja.md#it-reqread)<br>[ST-REQ-04](test-spec.ja.md#st-req-04) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-008"></a>**[SPEC-REQUIREMENT-008](specification.ja.md#spec-requirement-008)** SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [IT-REQRENDER](test-spec.ja.md#it-reqrender)<br>[ST-REQ-05](test-spec.ja.md#st-req-05) | ✅ |

### SWIMLANE — スイムレーン図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-001"></a>**[SPEC-SWIMLANE-001](specification.ja.md#spec-swimlane-001)** swimlane と swimlane-beta のいちばん外側の subgraph を、空のものも含めて、書いた順に帯状のレーンで並べる。中の subgraph は普通の枠にし、レーンの外のノードは題のないレーンにまとめる | [toLane](../../src/adapters/mermaid-layout.ts)<br>[](../../src/application/frame-shape.ts) | [IT-SWIMLAYOUT](test-spec.ja.md#it-swimlayout)<br>[IT-SWIMREAD](test-spec.ja.md#it-swimread)<br>[ST-SWIMLANE-01](test-spec.ja.md#st-swimlane-01) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-002"></a>**[SPEC-SWIMLANE-002](specification.ja.md#spec-swimlane-002)** LR・RL ではレーンを横に、TB・TD・BT では縦に伸ばす。どの向きでも、レーンをまたぐ矢印とその文字を編集できる | [toLane](../../src/adapters/mermaid-layout.ts) | [IT-SWIMLAYOUT](test-spec.ja.md#it-swimlayout)<br>[ST-SWIMLANE-01](test-spec.ja.md#st-swimlane-01) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-003"></a>**[SPEC-SWIMLANE-003](specification.ja.md#spec-swimlane-003)** レーンを足し、題を変え、中にノードを足せる。レーンを外しても、中のノードと矢印は残す | [SwimlaneTools](../../src/ui/SwimlaneTools.tsx) | [IT-SWIMLANE](test-spec.ja.md#it-swimlane)<br>[ST-SWIMLANE-02](test-spec.ja.md#st-swimlane-02)<br>[ST-SWIMLANE-04](test-spec.ja.md#st-swimlane-04) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-004"></a>**[SPEC-SWIMLANE-004](specification.ja.md#spec-swimlane-004)** レーンを 1 つ前か後ろへ動かせる。ノードの入るレーンや linkStyle の番号が指す矢印が変わるときは、理由を示して断る | [planSwimlaneEdit](../../src/domain/swimlane-edit.ts)<br>[FrameChoice](../../src/ui/FrameChoice.tsx)<br>[SwimlaneTools](../../src/ui/SwimlaneTools.tsx) | [IT-SWIMALL](test-spec.ja.md#it-swimall)<br>[ST-SWIMLANE-02](test-spec.ja.md#st-swimlane-02)<br>[ST-SWIMLANE-06](test-spec.ja.md#st-swimlane-06)<br>[ST-VSCODE-41](test-spec.ja.md#st-vscode-41) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-005"></a>**[SPEC-SWIMLANE-005](specification.ja.md#spec-swimlane-005)** ノードをドラッグか選択欄で別のレーンへ移し、レーンの外にも出せる。矢印・文字・ほかのノードのレーンは変えない | [planSwimlaneEdit](../../src/domain/swimlane-edit.ts)<br>[laneAt](../../src/ui/Diagram.tsx)<br>[SwimlaneTools](../../src/ui/SwimlaneTools.tsx) | [IT-SWIMALL](test-spec.ja.md#it-swimall)<br>[IT-SWIMPLACE](test-spec.ja.md#it-swimplace)<br>[ST-SWIMLANE-03](test-spec.ja.md#st-swimlane-03)<br>[ST-VSCODE-41](test-spec.ja.md#st-vscode-41) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-006"></a>**[SPEC-SWIMLANE-006](specification.ja.md#spec-swimlane-006)** 2 つのレーンに書かれたノードは、Mermaid と同じく先のレーンに入れ、そのことを知らせる。位置の指定と subgraph の中の direction は使われないことも知らせる | [hiddenInLanes](../../src/adapters/mermaid-parser.ts) | [IT-SWIMREAD](test-spec.ja.md#it-swimread)<br>[ST-SWIMLANE-04](test-spec.ja.md#st-swimlane-04) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-007"></a>**[SPEC-SWIMLANE-007](specification.ja.md#spec-swimlane-007)** ほかの本文・コメント・改行を保つ。結果を確かめられない書き換えは、理由を示して断る | [isExpectedSwimlaneEdit](../../src/application/swimlane-edit-check.ts) | [IT-SWIMALL](test-spec.ja.md#it-swimall)<br>[IT-SWIMLANE](test-spec.ja.md#it-swimlane)<br>[IT-SWIMPLACE](test-spec.ja.md#it-swimplace)<br>[ST-VSCODE-41](test-spec.ja.md#st-vscode-41) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-008"></a>**[SPEC-SWIMLANE-008](specification.ja.md#spec-swimlane-008)** SVG・PNG に書き出し、元の本文を Mermaid のレーンで確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [IT-SWIMRENDER](test-spec.ja.md#it-swimrender)<br>[ST-SWIMLANE-05](test-spec.ja.md#st-swimlane-05) | ✅ |

### TIMELINE — タイムライン

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-001"></a>**[SPEC-TIMELINE-001](specification.ja.md#spec-timeline-001)** 題・区分・時期・出来事を記述順に表示する。続きの行の出来事も直前の時期に含める | [parseTimelineDiagram](../../src/adapters/timeline-parser.ts)<br>[layoutTimeline](../../src/application/timeline-layout.ts)<br>[TimelineView](../../src/ui/TimelineViews.tsx) | [IT-TIMEREAD](test-spec.ja.md#it-timeread)<br>[ST-TIMELINE-01](test-spec.ja.md#st-timeline-01)<br>[ST-VSCODE-32](test-spec.ja.md#st-vscode-32) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-002"></a>**[SPEC-TIMELINE-002](specification.ja.md#spec-timeline-002)** 同名の区分も別々に表示する。時期は標準では左から右へ、TD では上から下へ並べる。出来事は時間軸と直角に並べる | [layoutTimeline](../../src/application/timeline-layout.ts)<br>[drawTimeline](../../src/application/timeline-layout.ts)<br>[TimelineView](../../src/ui/TimelineViews.tsx) | [IT-TIMEREAD](test-spec.ja.md#it-timeread)<br>[ST-TIMELINE-01](test-spec.ja.md#st-timeline-01) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-003"></a>**[SPEC-TIMELINE-003](specification.ja.md#spec-timeline-003)** 末尾か選んだ時期の次に時期を足し、文字を変え、出来事ごと削除できる | [planTimelineEdit](../../src/domain/timeline-edit.ts)<br>[TimelineItemView](../../src/ui/TimelineViews.tsx)<br>[TimelineTools](../../src/ui/TimelineViews.tsx) | [IT-TIMEEDIT](test-spec.ja.md#it-timeedit)<br>[ST-TIMELINE-02](test-spec.ja.md#st-timeline-02) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-004"></a>**[SPEC-TIMELINE-004](specification.ja.md#spec-timeline-004)** 時期の末尾か選んだ出来事の次に出来事を足し、文字を変え、選んだ出来事を削除できる | [planTimelineEdit](../../src/domain/timeline-edit.ts)<br>[TimelineItemView](../../src/ui/TimelineViews.tsx)<br>[TimelineTools](../../src/ui/TimelineViews.tsx) | [IT-TIMEEDIT](test-spec.ja.md#it-timeedit)<br>[ST-TIMELINE-02](test-spec.ja.md#st-timeline-02)<br>[ST-VSCODE-32](test-spec.ja.md#st-vscode-32) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-005"></a>**[SPEC-TIMELINE-005](specification.ja.md#spec-timeline-005)** 区分をまたぐ場合も隣の時期と出来事ごと入れ替える。出来事は同じ時期の中で並べ替える | [planTimelineEdit](../../src/domain/timeline-edit.ts)<br>[TimelineTools](../../src/ui/TimelineViews.tsx) | [IT-TIMEEDIT](test-spec.ja.md#it-timeedit)<br>[ST-TIMELINE-01](test-spec.ja.md#st-timeline-01)<br>[ST-TIMELINE-02](test-spec.ja.md#st-timeline-02) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-006"></a>**[SPEC-TIMELINE-006](specification.ja.md#spec-timeline-006)** 操作した箇所以外の文字・空白・コメント・改行を保つ。変更後の本文を読み直し、安全に変更できなければ理由を示して断る | [isExpectedTimelineEdit](../../src/application/timeline-edit-check.ts)<br>[planTimelineEdit](../../src/domain/timeline-edit.ts) | [IT-TIMEEDIT](test-spec.ja.md#it-timeedit)<br>[IT-TIMESAFE](test-spec.ja.md#it-timesafe)<br>[ST-TIMELINE-02](test-spec.ja.md#st-timeline-02)<br>[ST-TIMELINE-03](test-spec.ja.md#st-timeline-03)<br>[ST-VSCODE-32](test-spec.ja.md#st-vscode-32) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-007"></a>**[SPEC-TIMELINE-007](specification.ja.md#spec-timeline-007)** 表示しない読み上げ用の説明・描画設定・重複する題・HTML 書式や曖昧なラベルを知らせる | [parseTimelineDiagram](../../src/adapters/timeline-parser.ts) | [IT-TIMESAFE](test-spec.ja.md#it-timesafe)<br>[ST-TIMELINE-03](test-spec.ja.md#st-timeline-03) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-008"></a>**[SPEC-TIMELINE-008](specification.ja.md#spec-timeline-008)** 画面の配置で SVG・PNG に書き出し、本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts)<br>[drawTimeline](../../src/application/timeline-layout.ts) | [IT-TIMEREAD](test-spec.ja.md#it-timeread)<br>[ST-TIMELINE-04](test-spec.ja.md#st-timeline-04) | ✅ |

### USECASE — ユースケース図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-001"></a>**[SPEC-USECASE-001](specification.ja.md#spec-usecase-001)** アクター、楕円と四角のユースケース、システムの境界を区別して表示する。宣言のない線の端は、楕円のユースケースにする | [parseUsecaseDiagram](../../src/adapters/usecase-parser.ts) | [IT-USECASEREAD](test-spec.ja.md#it-usecaseread)<br>[ST-USECASE-01](test-spec.ja.md#st-usecase-01)<br>[ST-VSCODE-39](test-spec.ja.md#st-vscode-39) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-002"></a>**[SPEC-USECASE-002](specification.ja.md#spec-usecase-002)** 関連・包含（include）・拡張（extend）・汎化を、線と先の形と文字で区別して表示する | [parseUsecaseDiagram](../../src/adapters/usecase-parser.ts)<br>[endMarks](../../src/application/route-path.ts) | [IT-USECASEREAD](test-spec.ja.md#it-usecaseread)<br>[ST-USECASE-01](test-spec.ja.md#st-usecase-01) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-003"></a>**[SPEC-USECASE-003](specification.ja.md#spec-usecase-003)** アクターとユースケースを境界の内外に足し、ID を変えずに名前を変え、つながる線と一緒に消せる | [planUsecaseEdit](../../src/domain/usecase-edit.ts) | [IT-USECASEEDIT](test-spec.ja.md#it-usecaseedit)<br>[ST-USECASE-02](test-spec.ja.md#st-usecase-02)<br>[ST-VSCODE-39](test-spec.ja.md#st-vscode-39) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-004"></a>**[SPEC-USECASE-004](specification.ja.md#spec-usecase-004)** 要素をつなぎ、線の種類と文字を変え、消せる。両端の組み合わせで使えない種類は、理由を示して断る | [planUsecaseEdit](../../src/domain/usecase-edit.ts)<br>[UsecaseTools](../../src/ui/UsecaseTools.tsx) | [IT-USECASELINE](test-spec.ja.md#it-usecaseline)<br>[ST-USECASE-02](test-spec.ja.md#st-usecase-02)<br>[ST-VSCODE-39](test-spec.ja.md#st-vscode-39) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-005"></a>**[SPEC-USECASE-005](specification.ja.md#spec-usecase-005)** 境界を足し、題を変え、要素を出し入れし、枠だけを外せる。境界は 1 段だけにし、中に線を書かない | [planUsecaseEdit](../../src/domain/usecase-edit.ts)<br>[FrameChoice](../../src/ui/FrameChoice.tsx)<br>[UsecaseTools](../../src/ui/UsecaseTools.tsx) | [IT-USECASEBOUNDARY](test-spec.ja.md#it-usecaseboundary)<br>[ST-USECASE-03](test-spec.ja.md#st-usecase-03)<br>[ST-VSCODE-39](test-spec.ja.md#st-vscode-39) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-006"></a>**[SPEC-USECASE-006](specification.ja.md#spec-usecase-006)** ほかの本文・コメント・改行を保つ。メモや色などが指しているものを消すときは、対象と行を示して断る | [isExpectedUsecaseEdit](../../src/application/usecase-edit-check.ts)<br>[planUsecaseEdit](../../src/domain/usecase-edit.ts) | [IT-USECASEALL](test-spec.ja.md#it-usecaseall)<br>[IT-USECASEBOUNDARY](test-spec.ja.md#it-usecaseboundary)<br>[IT-USECASEEDIT](test-spec.ja.md#it-usecaseedit)<br>[IT-USECASELINE](test-spec.ja.md#it-usecaseline)<br>[ST-USECASE-04](test-spec.ja.md#st-usecase-04)<br>[ST-VSCODE-39](test-spec.ja.md#st-vscode-39) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-007"></a>**[SPEC-USECASE-007](specification.ja.md#spec-usecase-007)** アクターの種類、<<...>>、メモ、JSON ノードなど、図に出ない指定を知らせ、本文に残す | [parseUsecaseDiagram](../../src/adapters/usecase-parser.ts) | [IT-COLORKINDNOTE](test-spec.ja.md#it-colorkindnote)<br>[IT-USECASEREAD](test-spec.ja.md#it-usecaseread)<br>[ST-USECASE-04](test-spec.ja.md#st-usecase-04) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-008"></a>**[SPEC-USECASE-008](specification.ja.md#spec-usecase-008)** SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [IT-USECASERENDER](test-spec.ja.md#it-usecaserender)<br>[ST-USECASE-05](test-spec.ja.md#st-usecase-05) | ✅ |

### ARCH — 構造と開発

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-ARCH-01](requirements-spec.ja.md#arch) | <a id="spec-arch-001"></a>**[SPEC-ARCH-001](specification.ja.md#spec-arch-001)** 層の依存は、設計書 6.2 の向きだけにする | — | [SA-LAYER](test-spec.ja.md#sa-layer) | ✅ |
| [REQ-ARCH-02](requirements-spec.ja.md#arch) | <a id="spec-arch-002"></a>**[SPEC-ARCH-002](specification.ja.md#spec-arch-002)** つながりの抜けと食い違いを見つけたら、失敗させる | [findProblems](../../spec/tools/trace.ts) | [UT-DOC](test-spec.ja.md#ut-doc)<br>[UT-TRACE](test-spec.ja.md#ut-trace) | ✅ |
| [REQ-ARCH-02](requirements-spec.ja.md#arch) | <a id="spec-arch-003"></a>**[SPEC-ARCH-003](specification.ja.md#spec-arch-003)** 要求仕様書・設計書・テスト仕様書・マトリクス・カバレッジを、1 つのサイトからたどれる | [renderPage](../../spec/tools/pages.ts) | [UT-PAGE](test-spec.ja.md#ut-page) | ✅ |
| [REQ-ARCH-02](requirements-spec.ja.md#arch) | <a id="spec-arch-008"></a>**[SPEC-ARCH-008](specification.ja.md#spec-arch-008)** 仕様とファイルの対応を、要求グループごとの表にする。列は、そのグループに関係するファイルだけにする。サイトでは、表を動かしても、見出しの行と仕様の ID の列が残る | [filesTable](../../spec/tools/documents.ts) | [UT-MATRIX](test-spec.ja.md#ut-matrix)<br>[UT-MATRIXPAGE](test-spec.ja.md#ut-matrixpage) | ✅ |
| [REQ-ARCH-02](requirements-spec.ja.md#arch) | <a id="spec-arch-009"></a>**[SPEC-ARCH-009](specification.ja.md#spec-arch-009)** サイトでは、実装のリンクから宣言の行へ、テストの ID からテスト仕様書の行へ飛べ、Vitest のテストの ID の横に結果が出る | [renderPage](../../spec/tools/pages.ts) | [UT-FACTS](test-spec.ja.md#ut-facts)<br>[UT-TESTLINK](test-spec.ja.md#ut-testlink) | ✅ |
| [REQ-ARCH-02](requirements-spec.ja.md#arch) | <a id="spec-arch-010"></a>**[SPEC-ARCH-010](specification.ja.md#spec-arch-010)** サイトは概要のページから始まる。エディタが動く様子を見せ、拡張機能・ブラウザ版・すべての文書へ進める | [overview](../../spec/tools/overview.ts) | [UT-OVERVIEW](test-spec.ja.md#ut-overview) | ✅ |
| [REQ-ARCH-03](requirements-spec.ja.md#arch) | <a id="spec-arch-004"></a>**[SPEC-ARCH-004](specification.ja.md#spec-arch-004)** 拡張機能は MIT ライセンスで公開し、配るファイルに、その文と、同梱したライブラリのライセンスの文を入れる | — | [SA-PACKAGE](test-spec.ja.md#sa-package)<br>[ST-VSCODE-18](test-spec.ja.md#st-vscode-18) | ✅ |
| [REQ-ARCH-03](requirements-spec.ja.md#arch) | <a id="spec-arch-005"></a>**[SPEC-ARCH-005](specification.ja.md#spec-arch-005)** 説明に、アイコン・画面の画像・探すための語と、今の版の変更履歴をそろえる | — | [SA-PACKAGE](test-spec.ja.md#sa-package) | ✅ |
| [REQ-ARCH-04](requirements-spec.ja.md#arch) | <a id="spec-arch-006"></a>**[SPEC-ARCH-006](specification.ja.md#spec-arch-006)** 版のタグを push すると、検査した配布ファイルを Marketplace と GitHub Releases に出す。アクセス用の鍵は預けず、公開できる権限は公開する処理だけに渡す | — | [SA-RELEASE](test-spec.ja.md#sa-release) | ✅ |
| [REQ-ARCH-04](requirements-spec.ja.md#arch) | <a id="spec-arch-007"></a>**[SPEC-ARCH-007](specification.ja.md#spec-arch-007)** タグと版の番号が違う、変更履歴にその版がない、main にないコミットのどれかなら、公開せずに止まる | [releaseNotes](../../spec/tools/release.ts) | [SA-NOTES](test-spec.ja.md#sa-notes)<br>[SA-RELEASE](test-spec.ja.md#sa-release) | ✅ |

## 3. 仕様 × ファイル（XDDP 形式）

●は、仕様を実装しているファイル。数字は、テストの段階ごとの ID の数。仕様を変えるときは行を横に見て影響するファイルを、ファイルを変えるときは列を縦に見て確かめ直す仕様を探す。

### VIEW — 図の表示

<!-- matrix -->

| 仕様 | [local-range-use.ts](../../src/adapters/local-range-use.ts) | [local-settings.ts](../../src/adapters/local-settings.ts) | [mermaid-layout.ts](../../src/adapters/mermaid-layout.ts) | [mermaid-parser.ts](../../src/adapters/mermaid-parser.ts) | [node-paint.ts](../../src/adapters/node-paint.ts) | [bar-place.ts](../../src/application/bar-place.ts) | [code-ranges.ts](../../src/application/code-ranges.ts) | [code-target.ts](../../src/application/code-target.ts) | [decision-corners.ts](../../src/application/decision-corners.ts) | [decision-layout.ts](../../src/application/decision-layout.ts) | [decision-lines.ts](../../src/application/decision-lines.ts) | [diagram-view.ts](../../src/application/diagram-view.ts) | [edit-check.ts](../../src/application/edit-check.ts) | [find-text.ts](../../src/application/find-text.ts) | [frame-shape.ts](../../src/application/frame-shape.ts) | [geometry.ts](../../src/application/geometry.ts) | [line-jumps.ts](../../src/application/line-jumps.ts) | [minimap.ts](../../src/application/minimap.ts) | [placement.ts](../../src/application/placement.ts) | [right-angle-route.ts](../../src/application/right-angle-route.ts) | [route-path.ts](../../src/application/route-path.ts) | [selection-name.ts](../../src/application/selection-name.ts) | [source-document.ts](../../src/application/source-document.ts) | [links.ts](../../src/domain/links.ts) | [App.tsx](../../src/ui/App.tsx) | [CodeEditor.tsx](../../src/ui/CodeEditor.tsx) | [Diagram.tsx](../../src/ui/Diagram.tsx) | [FindBar.tsx](../../src/ui/FindBar.tsx) | [Minimap.tsx](../../src/ui/Minimap.tsx) | [PickSet.tsx](../../src/ui/PickSet.tsx) | [SelectionBar.tsx](../../src/ui/SelectionBar.tsx) | [Tips.tsx](../../src/ui/Tips.tsx) | [use-diagram.ts](../../src/ui/use-diagram.ts) | [use-range.ts](../../src/ui/use-range.ts) | [highlight.ts](../../src/vscode/highlight.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-VIEW-001](#spec-view-001) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-VIEW-002](#spec-view-002) |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  |  |
| [SPEC-VIEW-003](#spec-view-003) |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  |  |
| [SPEC-VIEW-004](#spec-view-004) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  | 1 |  |
| [SPEC-VIEW-005](#spec-view-005) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-VIEW-006](#spec-view-006) |  |  | ● | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 3 | 1 |  |
| [SPEC-VIEW-007](#spec-view-007) |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  |  |
| [SPEC-VIEW-015](#spec-view-015) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | 2 |  |
| [SPEC-VIEW-016](#spec-view-016) |  |  | ● |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  | 3 | 1 |  |
| [SPEC-VIEW-017](#spec-view-017) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  | 1 |  | 1 |  |
| [SPEC-VIEW-008](#spec-view-008) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  | ● |  |  |  |  |  |  |  |  | 2 |  |  |  |
| [SPEC-VIEW-009](#spec-view-009) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | 2 |  |
| [SPEC-VIEW-010](#spec-view-010) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-VIEW-011](#spec-view-011) |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  | 1 |  | 2 |  |
| [SPEC-VIEW-012](#spec-view-012) |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  | ● |  |  |  | 1 | 1 |  |
| [SPEC-VIEW-013](#spec-view-013) |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  | 1 |  |
| [SPEC-VIEW-014](#spec-view-014) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 2 |  |
| [SPEC-VIEW-018](#spec-view-018) |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  | 1 |  | 3 |  |
| [SPEC-VIEW-019](#spec-view-019) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● | ● |  |  |  |  |  |  |  |  |  | 4 |  |
| [SPEC-VIEW-020](#spec-view-020) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● | ● |  |  |  |  |  |  |  |  |  | 3 |  |
| [SPEC-VIEW-021](#spec-view-021) |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  | ● |  |  | 1 |  | 3 |  |
| [SPEC-VIEW-022](#spec-view-022) |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● | 1 |  | 4 |  |
| [SPEC-VIEW-023](#spec-view-023) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  | ● |  |  |  |  |  |  | ● |  |  |  |  | 3 |  |
| [SPEC-VIEW-024](#spec-view-024) |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  | ● |  |  | 1 |  | 4 |  |
| [SPEC-VIEW-025](#spec-view-025) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  | ● |  |  |  |  | 4 |  |
| [SPEC-VIEW-026](#spec-view-026) |  |  |  |  | ● |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 6 | 4 |  |
| [SPEC-VIEW-027](#spec-view-027) |  |  |  |  | ● |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 2 | 2 |  |
| [SPEC-VIEW-052](#spec-view-052) |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 2 | 1 |  |
| [SPEC-VIEW-028](#spec-view-028) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  | ● |  | ● |  |  |  |  |  |  | 1 |  | 3 |  |
| [SPEC-VIEW-029](#spec-view-029) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  | 1 |  | 2 |  |
| [SPEC-VIEW-030](#spec-view-030) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  | 3 |  |
| [SPEC-VIEW-031](#spec-view-031) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | 5 |  |
| [SPEC-VIEW-032](#spec-view-032) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  | ● |  |  |  | ● |  |  |  |  |  | 1 | 6 |  |
| [SPEC-VIEW-033](#spec-view-033) |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  |  | 1 |  | 5 |  |
| [SPEC-VIEW-053](#spec-view-053) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-VIEW-034](#spec-view-034) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  | 3 |  |
| [SPEC-VIEW-035](#spec-view-035) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  | 1 |  |
| [SPEC-VIEW-036](#spec-view-036) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  | ● |  |  |  | 7 |  |
| [SPEC-VIEW-037](#spec-view-037) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  | 4 |  |
| [SPEC-VIEW-043](#spec-view-043) | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 5 |  |
| [SPEC-VIEW-038](#spec-view-038) |  |  |  |  |  |  |  |  | ● | ● | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 | 3 |  |
| [SPEC-VIEW-039](#spec-view-039) |  |  |  |  |  |  |  |  |  | ● | ● |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 | 2 |  |
| [SPEC-VIEW-040](#spec-view-040) |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 3 |  |
| [SPEC-VIEW-041](#spec-view-041) |  |  |  |  |  |  |  |  | ● | ● | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-VIEW-042](#spec-view-042) |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-VIEW-044](#spec-view-044) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | 2 |  |
| [SPEC-VIEW-045](#spec-view-045) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  | 10 |  |
| [SPEC-VIEW-046](#spec-view-046) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | 2 |  |
| [SPEC-VIEW-047](#spec-view-047) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  | 2 |  |
| [SPEC-VIEW-048](#spec-view-048) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  | 1 |  |
| [SPEC-VIEW-049](#spec-view-049) |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 2 |  |
| [SPEC-VIEW-050](#spec-view-050) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  | ● |  |  |  |  |  |  |  |  | 1 |  | 2 |  |
| [SPEC-VIEW-051](#spec-view-051) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | 3 |  |

### EDIT — 図からの編集

<!-- matrix -->

| 仕様 | [mermaid-parser.ts](../../src/adapters/mermaid-parser.ts) | [one-change-check.ts](../../src/application/one-change-check.ts) | [removal-check.ts](../../src/application/removal-check.ts) | [route-path.ts](../../src/application/route-path.ts) | [arrow-kind.ts](../../src/domain/arrow-kind.ts) | [direction.ts](../../src/domain/direction.ts) | [label.ts](../../src/domain/label.ts) | [node-shape.ts](../../src/domain/node-shape.ts) | [plan-edit.ts](../../src/domain/plan-edit.ts) | [reconnect.ts](../../src/domain/reconnect.ts) | [remove.ts](../../src/domain/remove.ts) | [ArrowTools.tsx](../../src/ui/ArrowTools.tsx) | [Diagram.tsx](../../src/ui/Diagram.tsx) | [EdgeEnds.tsx](../../src/ui/EdgeEnds.tsx) | [LabelField.tsx](../../src/ui/LabelField.tsx) | [diagram-keys.ts](../../src/ui/diagram-keys.ts) | [use-diagram.ts](../../src/ui/use-diagram.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-EDIT-001](#spec-edit-001) |  |  |  |  |  |  | ● |  | ● |  |  |  | ● |  |  |  |  |  | 1 | 3 |  |
| [SPEC-EDIT-002](#spec-edit-002) |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  | 4 |  |
| [SPEC-EDIT-003](#spec-edit-003) |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  | 1 |  |
| [SPEC-EDIT-004](#spec-edit-004) |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  |  |  | 1 | 4 |  |
| [SPEC-EDIT-005](#spec-edit-005) |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  |  |  | 2 | 1 |  |
| [SPEC-EDIT-006](#spec-edit-006) |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-EDIT-007](#spec-edit-007) |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  |  |  | 2 | 4 |  |
| [SPEC-EDIT-008](#spec-edit-008) |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  | 1 |  |
| [SPEC-EDIT-025](#spec-edit-025) |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  | 4 |  |
| [SPEC-EDIT-026](#spec-edit-026) |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  | ● |  | 1 | 7 |  |
| [SPEC-EDIT-027](#spec-edit-027) |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  |  |  | 1 | 2 |  |
| [SPEC-EDIT-028](#spec-edit-028) |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  | 3 |  |
| [SPEC-EDIT-029](#spec-edit-029) |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  | 4 |  |
| [SPEC-EDIT-030](#spec-edit-030) |  | ● |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  |  |  | 1 | 3 |  |
| [SPEC-EDIT-009](#spec-edit-009) |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  | 6 |  |
| [SPEC-EDIT-010](#spec-edit-010) |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  | 1 | 3 |  |
| [SPEC-EDIT-011](#spec-edit-011) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  | 1 |  |
| [SPEC-EDIT-014](#spec-edit-014) |  |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  |  | 1 | 3 |  |
| [SPEC-EDIT-015](#spec-edit-015) |  | ● |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  | 3 | 2 |  |
| [SPEC-EDIT-016](#spec-edit-016) |  |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  |  | 2 | 1 |  |
| [SPEC-EDIT-017](#spec-edit-017) | ● |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-EDIT-018](#spec-edit-018) |  | ● |  |  | ● |  |  |  |  |  |  | ● |  |  |  |  |  |  | 1 | 3 |  |
| [SPEC-EDIT-019](#spec-edit-019) |  | ● |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 | 3 |  |
| [SPEC-EDIT-020](#spec-edit-020) |  | ● |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | 1 | 5 |  |
| [SPEC-EDIT-021](#spec-edit-021) | ● |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  | 1 | 3 |  |
| [SPEC-EDIT-022](#spec-edit-022) |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  | 1 | 5 |  |
| [SPEC-EDIT-023](#spec-edit-023) |  | ● |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  | 1 | 3 |  |
| [SPEC-EDIT-024](#spec-edit-024) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  | 2 |  |
| [SPEC-EDIT-012](#spec-edit-012) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  | 1 | 4 |  |
| [SPEC-EDIT-013](#spec-edit-013) |  |  | ● |  |  |  |  |  | ● |  |  |  |  |  |  |  | ● |  | 2 | 3 |  |

### MOVE — 配置の調整

<!-- matrix -->

| 仕様 | [mermaid-parser.ts](../../src/adapters/mermaid-parser.ts) | [placement.ts](../../src/application/placement.ts) | [plan-edit.ts](../../src/domain/plan-edit.ts) | [remove.ts](../../src/domain/remove.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|
| [SPEC-MOVE-001](#spec-move-001) |  |  | ● |  | ● |  | 1 | 6 |  |
| [SPEC-MOVE-002](#spec-move-002) | ● | ● |  |  |  | 1 | 1 | 1 |  |
| [SPEC-MOVE-003](#spec-move-003) |  | ● |  |  | ● | 1 |  | 1 |  |
| [SPEC-MOVE-004](#spec-move-004) |  |  |  |  | ● |  |  | 1 |  |
| [SPEC-MOVE-007](#spec-move-007) |  |  |  |  | ● |  |  | 3 |  |
| [SPEC-MOVE-005](#spec-move-005) |  |  | ● |  | ● |  | 2 | 1 |  |
| [SPEC-MOVE-006](#spec-move-006) |  |  |  | ● |  |  | 1 | 2 |  |

### HIST — 元に戻す

<!-- matrix -->

| 仕様 | [App.tsx](../../src/ui/App.tsx) | [CodeEditor.tsx](../../src/ui/CodeEditor.tsx) | [diagram-keys.ts](../../src/ui/diagram-keys.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|
| [SPEC-HIST-001](#spec-hist-001) | ● | ● |  |  |  | 12 |  |
| [SPEC-HIST-002](#spec-hist-002) |  |  | ● |  |  | 1 |  |

### FILE — ファイルと下書き

<!-- matrix -->

| 仕様 | [browser-files.ts](../../src/adapters/browser-files.ts) | [local-drafts.ts](../../src/adapters/local-drafts.ts) | [line-endings.ts](../../src/application/line-endings.ts) | [App.tsx](../../src/ui/App.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|
| [SPEC-FILE-001](#spec-file-001) | ● |  |  | ● |  |  | 2 |  |
| [SPEC-FILE-002](#spec-file-002) |  |  | ● |  | 1 |  | 1 |  |
| [SPEC-FILE-003](#spec-file-003) | ● |  |  |  |  |  | 1 |  |
| [SPEC-FILE-004](#spec-file-004) |  |  |  | ● |  |  | 2 |  |
| [SPEC-FILE-005](#spec-file-005) | ● |  |  | ● |  |  | 1 |  |
| [SPEC-FILE-006](#spec-file-006) | ● |  |  |  |  |  | 1 |  |
| [SPEC-FILE-007](#spec-file-007) |  |  |  | ● |  |  | 1 |  |
| [SPEC-FILE-008](#spec-file-008) |  | ● |  | ● |  |  | 2 |  |

### EXPORT — 画像と、Mermaid での確認

<!-- matrix -->

| 仕様 | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [diagram-svg.ts](../../src/application/diagram-svg.ts) | [image-file.ts](../../src/application/image-file.ts) | [Preview.tsx](../../src/ui/Preview.tsx) | [copy-image.ts](../../src/ui/copy-image.ts) | [diagram-keys.ts](../../src/ui/diagram-keys.ts) | [download.ts](../../src/ui/download.ts) | [image-data.ts](../../src/ui/image-data.ts) | [use-images.tsx](../../src/ui/use-images.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-EXPORT-001](#spec-export-001) |  | ● | ● |  |  |  | ● |  | ● | 2 |  | 7 |  |
| [SPEC-EXPORT-002](#spec-export-002) |  |  |  |  |  |  | ● | ● |  |  |  | 1 |  |
| [SPEC-EXPORT-003](#spec-export-003) |  |  |  |  |  |  |  |  | ● |  |  | 2 |  |
| [SPEC-EXPORT-009](#spec-export-009) |  |  |  |  | ● |  |  | ● | ● |  |  | 3 |  |
| [SPEC-EXPORT-010](#spec-export-010) |  |  |  |  | ● |  |  |  |  |  |  | 2 |  |
| [SPEC-EXPORT-004](#spec-export-004) | ● |  |  | ● |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-EXPORT-005](#spec-export-005) |  |  | ● | ● |  |  | ● | ● |  | 1 |  | 1 |  |
| [SPEC-EXPORT-006](#spec-export-006) | ● |  |  | ● |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-EXPORT-007](#spec-export-007) |  |  |  |  |  |  |  |  | ● |  |  | 2 |  |
| [SPEC-EXPORT-008](#spec-export-008) |  |  |  |  |  | ● |  |  |  |  |  | 2 |  |
| [SPEC-EXPORT-011](#spec-export-011) | ● |  |  |  |  |  |  |  |  |  | 2 | 1 |  |

### VSC — VS Code の拡張機能

<!-- matrix -->

| 仕様 | [code-problems.ts](../../src/application/code-problems.ts) | [document-link.ts](../../src/application/document-link.ts) | [image-file.ts](../../src/application/image-file.ts) | [markdown-block.ts](../../src/application/markdown-block.ts) | [markdown-link.ts](../../src/application/markdown-link.ts) | [source-document.ts](../../src/application/source-document.ts) | [EmbeddedApp.tsx](../../src/ui/EmbeddedApp.tsx) | [use-images.tsx](../../src/ui/use-images.tsx) | [extension.ts](../../src/vscode/extension.ts) | [highlight.ts](../../src/vscode/highlight.ts) | [problems.ts](../../src/vscode/problems.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-VSC-001](#spec-vsc-001) |  |  |  |  |  |  |  |  | ● |  |  |  |  | 1 |  |
| [SPEC-VSC-013](#spec-vsc-013) |  |  |  |  |  |  |  |  | ● |  |  |  |  | 2 |  |
| [SPEC-VSC-002](#spec-vsc-002) |  |  |  |  |  |  |  |  | ● |  |  |  |  | 3 |  |
| [SPEC-VSC-003](#spec-vsc-003) |  |  |  |  |  |  |  |  | ● |  |  |  |  | 3 |  |
| [SPEC-VSC-025](#spec-vsc-025) |  | ● |  |  |  |  | ● |  | ● |  |  | 1 |  | 1 |  |
| [SPEC-VSC-004](#spec-vsc-004) |  | ● |  |  |  |  | ● |  |  |  |  |  |  | 1 |  |
| [SPEC-VSC-005](#spec-vsc-005) |  | ● |  |  |  |  | ● |  |  |  |  |  |  | 27 |  |
| [SPEC-VSC-006](#spec-vsc-006) |  | ● |  |  |  |  | ● |  | ● |  |  |  |  | 3 |  |
| [SPEC-VSC-007](#spec-vsc-007) |  | ● |  |  |  |  | ● |  |  |  |  |  |  | 1 |  |
| [SPEC-VSC-008](#spec-vsc-008) |  | ● |  |  |  |  |  |  |  |  |  | 1 |  |  |  |
| [SPEC-VSC-009](#spec-vsc-009) |  |  | ● |  |  |  |  | ● | ● |  |  | 1 |  | 2 |  |
| [SPEC-VSC-010](#spec-vsc-010) |  |  | ● |  |  |  |  | ● | ● |  |  | 1 |  | 1 |  |
| [SPEC-VSC-011](#spec-vsc-011) | ● |  |  |  |  |  |  |  |  |  | ● | 1 |  | 2 |  |
| [SPEC-VSC-012](#spec-vsc-012) | ● |  |  |  |  |  |  |  |  |  |  | 1 |  |  |  |
| [SPEC-VSC-014](#spec-vsc-014) |  |  |  | ● |  |  |  |  | ● |  |  | 1 |  | 1 |  |
| [SPEC-VSC-015](#spec-vsc-015) |  |  |  | ● | ● |  |  |  |  |  |  | 2 |  | 1 |  |
| [SPEC-VSC-016](#spec-vsc-016) |  |  |  | ● | ● |  |  |  |  |  |  | 2 |  | 2 |  |
| [SPEC-VSC-017](#spec-vsc-017) |  |  |  | ● | ● |  |  |  |  |  |  | 1 |  | 2 |  |
| [SPEC-VSC-018](#spec-vsc-018) |  |  |  | ● |  | ● |  |  |  | ● |  |  |  | 2 |  |
| [SPEC-VSC-019](#spec-vsc-019) |  | ● |  | ● |  |  |  |  | ● |  |  |  |  | 3 |  |
| [SPEC-VSC-020](#spec-vsc-020) |  |  |  |  |  |  |  |  | ● |  |  |  |  | 3 |  |
| [SPEC-VSC-021](#spec-vsc-021) |  |  |  |  |  |  |  |  | ● |  |  |  |  | 3 |  |
| [SPEC-VSC-022](#spec-vsc-022) |  |  |  |  |  |  |  |  | ● |  |  | 1 |  | 2 |  |
| [SPEC-VSC-023](#spec-vsc-023) |  |  |  |  |  |  | ● |  | ● |  |  |  |  | 1 |  |
| [SPEC-VSC-024](#spec-vsc-024) |  |  |  |  |  |  |  |  | ● |  |  |  |  | 1 |  |
| [SPEC-VSC-026](#spec-vsc-026) |  |  |  |  |  |  |  |  | ● |  |  |  |  | 1 |  |

### STATE — 状態遷移図

<!-- matrix -->

| 仕様 | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [state-parser.ts](../../src/adapters/state-parser.ts) | [diagram-view.ts](../../src/application/diagram-view.ts) | [state-edit-check.ts](../../src/application/state-edit-check.ts) | [label.ts](../../src/domain/label.ts) | [state-edit.ts](../../src/domain/state-edit.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | [use-diagram.ts](../../src/ui/use-diagram.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-STATE-001](#spec-state-001) |  | ● |  |  |  |  |  |  |  | 1 | 2 |  |
| [SPEC-STATE-002](#spec-state-002) |  | ● |  |  |  |  | ● |  |  | 1 | 2 |  |
| [SPEC-STATE-003](#spec-state-003) |  |  |  |  | ● | ● | ● |  |  | 1 | 3 |  |
| [SPEC-STATE-004](#spec-state-004) |  |  |  |  |  | ● | ● |  |  |  | 1 |  |
| [SPEC-STATE-009](#spec-state-009) |  |  |  |  |  | ● | ● |  |  |  | 1 |  |
| [SPEC-STATE-005](#spec-state-005) |  |  |  |  |  | ● |  |  |  | 1 | 1 |  |
| [SPEC-STATE-008](#spec-state-008) | ● |  |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-STATE-006](#spec-state-006) |  |  |  | ● |  | ● |  | ● |  | 3 | 1 |  |
| [SPEC-STATE-007](#spec-state-007) |  |  | ● |  |  |  |  |  |  |  | 1 |  |

### SEQ — シーケンス図

<!-- matrix -->

| 仕様 | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [sequence-parser.ts](../../src/adapters/sequence-parser.ts) | [diagram-svg.ts](../../src/application/diagram-svg.ts) | [diagram-view.ts](../../src/application/diagram-view.ts) | [geometry.ts](../../src/application/geometry.ts) | [route-path.ts](../../src/application/route-path.ts) | [sequence-edit-check.ts](../../src/application/sequence-edit-check.ts) | [sequence-frame-shape.ts](../../src/application/sequence-frame-shape.ts) | [sequence-layout.ts](../../src/application/sequence-layout.ts) | [sequence-number.ts](../../src/application/sequence-number.ts) | [activation.ts](../../src/domain/activation.ts) | [label.ts](../../src/domain/label.ts) | [message-arrow.ts](../../src/domain/message-arrow.ts) | [sequence-box.ts](../../src/domain/sequence-box.ts) | [sequence-edit.ts](../../src/domain/sequence-edit.ts) | [sequence-frame.ts](../../src/domain/sequence-frame.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | [MessageLine.tsx](../../src/ui/MessageLine.tsx) | [MessageTools.tsx](../../src/ui/MessageTools.tsx) | [use-diagram.ts](../../src/ui/use-diagram.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-SEQ-001](#spec-seq-001) |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 | 2 |  |
| [SPEC-SEQ-002](#spec-seq-002) |  |  |  |  | ● |  |  |  | ● |  |  |  |  |  |  |  | ● |  |  |  | 1 | 1 | 2 |  |
| [SPEC-SEQ-003](#spec-seq-003) |  |  |  |  |  |  |  |  |  |  |  | ● |  |  | ● |  | ● |  |  |  |  | 1 | 3 |  |
| [SPEC-SEQ-004](#spec-seq-004) |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  | ● |  |  |  |  | 1 | 1 |  |
| [SPEC-SEQ-005](#spec-seq-005) |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-SEQ-008](#spec-seq-008) | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-SEQ-009](#spec-seq-009) |  | ● |  |  |  |  |  |  | ● | ● |  |  |  |  |  |  |  |  |  |  | 1 | 1 | 1 |  |
| [SPEC-SEQ-010](#spec-seq-010) |  |  |  |  |  |  |  |  | ● |  | ● |  |  |  |  |  | ● |  |  |  | 1 | 1 | 1 |  |
| [SPEC-SEQ-011](#spec-seq-011) |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  | ● |  |  |  |  | 1 | 2 |  |
| [SPEC-SEQ-012](#spec-seq-012) |  |  |  |  |  |  |  | ● | ● |  |  |  |  |  |  |  | ● |  |  |  | 1 | 1 | 1 |  |
| [SPEC-SEQ-013](#spec-seq-013) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● | ● |  |  |  |  | 1 | 1 |  |
| [SPEC-SEQ-014](#spec-seq-014) |  |  | ● |  |  |  |  |  | ● |  |  |  |  |  |  |  | ● |  |  |  | 1 | 1 | 3 |  |
| [SPEC-SEQ-015](#spec-seq-015) |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 2 |  |
| [SPEC-SEQ-016](#spec-seq-016) |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  | ● |  |  |  | 3 |  |
| [SPEC-SEQ-017](#spec-seq-017) |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  | 1 | 1 | 2 |  |
| [SPEC-SEQ-018](#spec-seq-018) |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  | 1 | 2 |  |
| [SPEC-SEQ-019](#spec-seq-019) |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  | 1 | 2 |  |
| [SPEC-SEQ-020](#spec-seq-020) |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-SEQ-021](#spec-seq-021) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | ● | ● |  |  |  |  | 4 |  |
| [SPEC-SEQ-022](#spec-seq-022) |  |  |  |  |  |  |  |  | ● |  |  |  |  |  | ● |  |  |  |  |  | 1 | 1 | 2 |  |
| [SPEC-SEQ-023](#spec-seq-023) |  |  |  |  |  |  |  |  |  |  |  |  |  | ● |  |  | ● |  |  |  |  | 1 | 5 |  |
| [SPEC-SEQ-024](#spec-seq-024) |  |  |  |  |  |  |  |  | ● |  |  |  |  |  | ● |  | ● | ● |  |  | 1 | 1 | 4 |  |
| [SPEC-SEQ-006](#spec-seq-006) |  |  |  |  |  |  | ● |  |  |  |  |  |  |  | ● | ● |  |  |  | ● |  | 9 | 1 |  |
| [SPEC-SEQ-007](#spec-seq-007) |  |  |  | ● |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 1 |  |

### CLASS — クラス図

<!-- matrix -->

| 仕様 | [class-parser.ts](../../src/adapters/class-parser.ts) | [mermaid-layout.ts](../../src/adapters/mermaid-layout.ts) | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [class-box.ts](../../src/application/class-box.ts) | [class-edit-check.ts](../../src/application/class-edit-check.ts) | [diagram-svg.ts](../../src/application/diagram-svg.ts) | [diagram-view.ts](../../src/application/diagram-view.ts) | [route-path.ts](../../src/application/route-path.ts) | [class-edit.ts](../../src/domain/class-edit.ts) | [class-member.ts](../../src/domain/class-member.ts) | [label.ts](../../src/domain/label.ts) | [namespace-edit.ts](../../src/domain/namespace-edit.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | [FrameChoice.tsx](../../src/ui/FrameChoice.tsx) | [use-diagram.ts](../../src/ui/use-diagram.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-CLASS-001](#spec-class-001) | ● |  |  | ● |  |  |  |  |  |  |  |  | ● |  |  | 1 | 1 | 1 |  |
| [SPEC-CLASS-002](#spec-class-002) | ● | ● |  |  |  |  |  | ● |  |  |  |  | ● |  |  | 1 | 2 | 1 |  |
| [SPEC-CLASS-003](#spec-class-003) |  |  |  |  |  |  |  |  | ● |  |  |  | ● |  |  |  | 1 | 2 |  |
| [SPEC-CLASS-004](#spec-class-004) |  |  |  |  |  |  |  |  | ● |  | ● |  | ● |  |  |  | 1 | 1 |  |
| [SPEC-CLASS-005](#spec-class-005) |  |  |  |  |  |  |  |  | ● |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-CLASS-008](#spec-class-008) |  |  | ● |  |  | ● |  |  |  |  |  |  |  |  |  | 1 |  | 2 |  |
| [SPEC-CLASS-009](#spec-class-009) | ● |  |  |  | ● |  |  |  | ● |  |  |  | ● |  |  |  | 1 | 1 |  |
| [SPEC-CLASS-010](#spec-class-010) |  |  |  |  | ● |  |  |  | ● | ● |  |  | ● |  |  | 1 |  | 1 |  |
| [SPEC-CLASS-011](#spec-class-011) | ● |  |  |  | ● |  |  |  |  |  |  |  | ● |  |  |  | 1 | 3 |  |
| [SPEC-CLASS-012](#spec-class-012) |  |  |  |  |  |  |  |  |  |  |  | ● |  | ● |  |  | 1 | 4 |  |
| [SPEC-CLASS-013](#spec-class-013) |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  | 1 | 2 |  |
| [SPEC-CLASS-014](#spec-class-014) |  |  |  |  |  |  |  |  |  |  |  | ● |  |  |  |  | 1 | 1 |  |
| [SPEC-CLASS-006](#spec-class-006) |  |  |  |  | ● |  |  |  | ● |  |  |  |  |  | ● |  | 2 | 1 |  |
| [SPEC-CLASS-007](#spec-class-007) |  |  |  |  |  |  | ● |  |  |  |  |  |  |  |  |  | 1 |  |  |

### ER — ER 図

<!-- matrix -->

| 仕様 | [er-parser.ts](../../src/adapters/er-parser.ts) | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [diagram-svg.ts](../../src/application/diagram-svg.ts) | [diagram-view.ts](../../src/application/diagram-view.ts) | [entity-box.ts](../../src/application/entity-box.ts) | [er-edit-check.ts](../../src/application/er-edit-check.ts) | [route-path.ts](../../src/application/route-path.ts) | [er-edit.ts](../../src/domain/er-edit.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-ER-001](#spec-er-001) | ● |  |  |  | ● |  |  |  |  | 2 | 1 | 1 |  |
| [SPEC-ER-002](#spec-er-002) | ● |  |  |  |  |  | ● |  |  | 1 | 1 | 1 |  |
| [SPEC-ER-003](#spec-er-003) |  |  |  |  |  |  |  | ● |  |  | 1 | 2 |  |
| [SPEC-ER-004](#spec-er-004) |  |  |  |  |  |  |  | ● |  |  | 1 | 1 |  |
| [SPEC-ER-005](#spec-er-005) |  |  |  |  |  |  |  | ● |  |  | 1 | 1 |  |
| [SPEC-ER-009](#spec-er-009) |  |  |  |  |  |  |  | ● | ● |  | 1 | 3 |  |
| [SPEC-ER-010](#spec-er-010) |  |  |  |  |  |  |  | ● | ● |  | 1 | 1 |  |
| [SPEC-ER-008](#spec-er-008) |  | ● | ● |  |  |  |  |  |  | 1 |  | 1 |  |
| [SPEC-ER-006](#spec-er-006) |  |  |  |  |  | ● |  | ● |  |  | 3 | 3 |  |
| [SPEC-ER-007](#spec-er-007) |  |  |  | ● |  |  |  |  |  |  | 1 |  |  |

### MIND — マインドマップ

<!-- matrix -->

| 仕様 | [mermaid-layout.ts](../../src/adapters/mermaid-layout.ts) | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [mindmap-parser.ts](../../src/adapters/mindmap-parser.ts) | [diagram-svg.ts](../../src/application/diagram-svg.ts) | [diagram-view.ts](../../src/application/diagram-view.ts) | [mindmap-edit-check.ts](../../src/application/mindmap-edit-check.ts) | [mindmap-edit.ts](../../src/domain/mindmap-edit.ts) | [mindmap-fold.ts](../../src/domain/mindmap-fold.ts) | [BranchLine.tsx](../../src/ui/BranchLine.tsx) | [Diagram.tsx](../../src/ui/Diagram.tsx) | [measure.ts](../../src/ui/measure.ts) | [use-diagram.ts](../../src/ui/use-diagram.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-MIND-001](#spec-mind-001) | ● |  | ● |  |  |  |  |  |  |  | ● |  |  | 1 | 1 |  |
| [SPEC-MIND-002](#spec-mind-002) |  |  |  |  |  | ● | ● |  |  | ● |  | ● |  | 2 | 3 |  |
| [SPEC-MIND-003](#spec-mind-003) |  |  |  |  |  |  | ● |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-MIND-004](#spec-mind-004) |  |  |  |  |  |  | ● |  |  | ● |  |  |  | 1 | 2 |  |
| [SPEC-MIND-009](#spec-mind-009) |  |  |  |  |  |  |  |  | ● | ● |  |  |  |  | 2 |  |
| [SPEC-MIND-010](#spec-mind-010) |  |  |  |  |  |  |  |  | ● | ● |  |  |  |  | 2 |  |
| [SPEC-MIND-011](#spec-mind-011) |  |  |  |  |  |  | ● |  |  |  |  | ● |  | 1 | 4 |  |
| [SPEC-MIND-005](#spec-mind-005) |  |  |  |  |  |  | ● |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-MIND-008](#spec-mind-008) |  | ● |  | ● |  |  |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-MIND-006](#spec-mind-006) |  |  |  |  |  | ● | ● |  |  |  |  |  |  | 6 | 2 |  |
| [SPEC-MIND-007](#spec-mind-007) |  |  |  |  | ● |  |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-MIND-012](#spec-mind-012) |  |  |  |  |  |  |  | ● |  | ● |  | ● |  | 3 | 3 |  |
| [SPEC-MIND-016](#spec-mind-016) |  |  |  |  |  |  |  | ● |  |  |  | ● |  | 1 | 1 |  |
| [SPEC-MIND-013](#spec-mind-013) |  |  |  |  |  | ● |  | ● |  |  |  | ● |  | 2 | 4 |  |
| [SPEC-MIND-014](#spec-mind-014) |  |  |  |  |  |  |  | ● |  | ● |  |  |  | 1 | 1 |  |
| [SPEC-MIND-015](#spec-mind-015) |  |  |  |  |  |  |  |  |  |  |  | ● |  |  | 2 |  |

### BLOCK — ブロック図

<!-- matrix -->

| 仕様 | [block-parser.ts](../../src/adapters/block-parser.ts) | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [block-edit-check.ts](../../src/application/block-edit-check.ts) | [block-layout.ts](../../src/application/block-layout.ts) | [diagram-view.ts](../../src/application/diagram-view.ts) | [block-edit.ts](../../src/domain/block-edit.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-BLOCK-001](#spec-block-001) | ● |  |  | ● |  |  |  |  | 1 | 2 |  |
| [SPEC-BLOCK-002](#spec-block-002) | ● |  |  | ● |  |  |  |  | 1 | 1 |  |
| [SPEC-BLOCK-003](#spec-block-003) |  |  |  |  |  | ● |  |  | 1 | 3 |  |
| [SPEC-BLOCK-004](#spec-block-004) |  |  |  |  |  | ● | ● |  | 1 | 2 |  |
| [SPEC-BLOCK-005](#spec-block-005) |  |  |  |  |  | ● | ● |  | 1 | 1 |  |
| [SPEC-BLOCK-008](#spec-block-008) |  | ● |  |  |  |  |  |  |  | 2 |  |
| [SPEC-BLOCK-006](#spec-block-006) |  |  | ● |  |  | ● |  |  | 1 | 3 |  |
| [SPEC-BLOCK-007](#spec-block-007) |  |  |  |  | ● |  |  |  | 1 | 1 |  |

### GANTT — ガントチャート

<!-- matrix -->

| 仕様 | [gantt-parser.ts](../../src/adapters/gantt-parser.ts) | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [diagram-svg.ts](../../src/application/diagram-svg.ts) | [diagram-view.ts](../../src/application/diagram-view.ts) | [gantt-edit-check.ts](../../src/application/gantt-edit-check.ts) | [gantt-layout.ts](../../src/application/gantt-layout.ts) | [gantt-shape.ts](../../src/application/gantt-shape.ts) | [gantt-edit.ts](../../src/domain/gantt-edit.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | [GanttTools.tsx](../../src/ui/GanttTools.tsx) | [GanttViews.tsx](../../src/ui/GanttViews.tsx) | [use-diagram.ts](../../src/ui/use-diagram.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-GANTT-001](#spec-gantt-001) | ● |  |  |  |  | ● |  |  |  |  | ● |  |  | 2 | 1 |  |
| [SPEC-GANTT-002](#spec-gantt-002) | ● |  |  |  |  |  | ● |  |  |  | ● |  |  | 1 | 2 |  |
| [SPEC-GANTT-010](#spec-gantt-010) |  |  |  |  | ● |  |  | ● |  | ● |  |  |  | 1 | 3 |  |
| [SPEC-GANTT-003](#spec-gantt-003) |  |  |  |  |  |  |  | ● | ● |  |  | ● |  | 1 | 3 |  |
| [SPEC-GANTT-004](#spec-gantt-004) |  |  |  |  |  | ● |  | ● | ● |  | ● |  |  | 1 | 3 |  |
| [SPEC-GANTT-005](#spec-gantt-005) | ● |  |  |  |  |  |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-GANTT-009](#spec-gantt-009) |  |  |  |  |  | ● |  |  |  |  |  |  |  |  | 1 |  |
| [SPEC-GANTT-008](#spec-gantt-008) |  | ● | ● |  |  |  |  |  |  |  |  |  |  | 1 | 3 |  |
| [SPEC-GANTT-006](#spec-gantt-006) |  |  |  |  | ● |  |  | ● |  |  |  |  |  | 3 | 1 |  |
| [SPEC-GANTT-007](#spec-gantt-007) |  |  |  | ● |  |  |  |  |  |  |  |  |  | 1 | 1 |  |

### LANG — 表示する言語

<!-- matrix -->

| 仕様 | [languages.ts](../../spec/tools/languages.ts) | [pages.ts](../../spec/tools/pages.ts) | [text.ts](../../src/domain/text.ts) | [language.ts](../../src/ui/language.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|
| [SPEC-LANG-001](#spec-lang-001) |  |  | ● | ● | 1 |  | 5 |  |
| [SPEC-LANG-002](#spec-lang-002) |  |  |  | ● |  |  | 1 |  |
| [SPEC-LANG-003](#spec-lang-003) |  |  | ● |  |  |  |  | 1 |
| [SPEC-LANG-004](#spec-lang-004) |  | ● |  |  | 1 |  |  |  |
| [SPEC-LANG-005](#spec-lang-005) | ● |  |  |  | 1 |  |  |  |

### C4 — C4 コンテナ図

<!-- matrix -->

| 仕様 | [c4-parser.ts](../../src/adapters/c4-parser.ts) | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [c4-caption.ts](../../src/application/c4-caption.ts) | [c4-edit-check.ts](../../src/application/c4-edit-check.ts) | [c4-boundary-edit.ts](../../src/domain/c4-boundary-edit.ts) | [c4-edit.ts](../../src/domain/c4-edit.ts) | [C4BoundaryTools.tsx](../../src/ui/C4BoundaryTools.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-C4-001](#spec-c4-001) | ● |  | ● |  |  |  |  |  | 1 | 1 |  |
| [SPEC-C4-002](#spec-c4-002) | ● |  | ● |  |  |  |  |  | 1 | 1 |  |
| [SPEC-C4-003](#spec-c4-003) |  |  |  |  |  | ● |  |  | 1 | 1 |  |
| [SPEC-C4-004](#spec-c4-004) |  |  |  |  |  | ● |  |  | 1 | 2 |  |
| [SPEC-C4-005](#spec-c4-005) |  |  |  |  |  | ● |  |  | 1 | 1 |  |
| [SPEC-C4-006](#spec-c4-006) |  |  |  | ● |  | ● |  |  | 5 | 5 |  |
| [SPEC-C4-007](#spec-c4-007) | ● |  |  |  |  |  |  |  | 2 | 1 |  |
| [SPEC-C4-008](#spec-c4-008) |  | ● | ● |  |  |  |  |  | 1 | 2 |  |
| [SPEC-C4-009](#spec-c4-009) | ● |  |  | ● | ● |  | ● |  | 3 | 3 |  |
| [SPEC-C4-010](#spec-c4-010) | ● |  |  | ● | ● |  |  |  | 3 | 2 |  |

### GROUP — フローチャートと状態遷移図の枠

<!-- matrix -->

| 仕様 | [connect-check.ts](../../src/application/connect-check.ts) | [group-edit-check.ts](../../src/application/group-edit-check.ts) | [placement.ts](../../src/application/placement.ts) | [frame-connect.ts](../../src/domain/frame-connect.ts) | [frame-place.ts](../../src/domain/frame-place.ts) | [group-edit.ts](../../src/domain/group-edit.ts) | [node-place.ts](../../src/domain/node-place.ts) | [remove.ts](../../src/domain/remove.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | [use-diagram.ts](../../src/ui/use-diagram.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-GROUP-001](#spec-group-001) |  |  |  |  |  | ● |  |  | ● |  |  | 1 | 2 |  |
| [SPEC-GROUP-002](#spec-group-002) |  |  |  |  |  | ● |  |  | ● |  |  | 1 | 4 |  |
| [SPEC-GROUP-003](#spec-group-003) |  |  |  |  |  | ● |  |  | ● |  |  | 1 | 1 |  |
| [SPEC-GROUP-004](#spec-group-004) |  |  |  |  |  | ● |  |  | ● |  |  | 1 | 1 |  |
| [SPEC-GROUP-009](#spec-group-009) |  |  |  |  | ● |  |  |  | ● |  |  | 2 | 3 |  |
| [SPEC-GROUP-010](#spec-group-010) |  |  |  |  | ● |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-GROUP-011](#spec-group-011) |  |  | ● |  | ● |  |  |  | ● |  | 1 | 2 | 4 |  |
| [SPEC-GROUP-012](#spec-group-012) |  |  | ● |  |  |  | ● |  | ● |  |  | 1 | 8 |  |
| [SPEC-GROUP-013](#spec-group-013) |  |  |  |  |  |  | ● |  |  |  |  | 1 | 3 |  |
| [SPEC-GROUP-005](#spec-group-005) |  | ● |  |  |  | ● |  |  |  | ● |  | 3 | 3 |  |
| [SPEC-GROUP-006](#spec-group-006) |  |  |  | ● |  |  |  |  | ● |  |  | 2 | 5 |  |
| [SPEC-GROUP-007](#spec-group-007) |  |  |  |  |  |  |  | ● |  |  |  | 1 | 1 |  |
| [SPEC-GROUP-008](#spec-group-008) | ● |  |  | ● |  |  |  |  |  |  |  | 2 | 2 |  |

### JOURNEY — ユーザージャーニー

<!-- matrix -->

| 仕様 | [journey-parser.ts](../../src/adapters/journey-parser.ts) | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [diagram-svg.ts](../../src/application/diagram-svg.ts) | [journey-edit-check.ts](../../src/application/journey-edit-check.ts) | [journey-layout.ts](../../src/application/journey-layout.ts) | [journey-edit.ts](../../src/domain/journey-edit.ts) | [JourneyViews.tsx](../../src/ui/JourneyViews.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-JOURNEY-001](#spec-journey-001) | ● |  |  |  | ● |  | ● |  | 1 | 1 |  |
| [SPEC-JOURNEY-002](#spec-journey-002) |  |  |  |  | ● |  | ● |  | 1 | 1 |  |
| [SPEC-JOURNEY-003](#spec-journey-003) |  |  |  |  |  | ● | ● |  | 1 | 2 |  |
| [SPEC-JOURNEY-004](#spec-journey-004) |  |  |  |  |  | ● |  |  | 1 | 2 |  |
| [SPEC-JOURNEY-005](#spec-journey-005) |  |  |  |  |  | ● | ● |  | 1 | 1 |  |
| [SPEC-JOURNEY-006](#spec-journey-006) |  |  |  | ● |  | ● |  |  | 1 | 3 |  |
| [SPEC-JOURNEY-007](#spec-journey-007) | ● |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-JOURNEY-008](#spec-journey-008) |  | ● | ● |  |  |  |  |  | 1 | 2 |  |

### NOTE — メモ

<!-- matrix -->

| 仕様 | [class-parser.ts](../../src/adapters/class-parser.ts) | [mermaid-layout.ts](../../src/adapters/mermaid-layout.ts) | [state-parser.ts](../../src/adapters/state-parser.ts) | [diagram-svg.ts](../../src/application/diagram-svg.ts) | [note-check.ts](../../src/application/note-check.ts) | [sequence-layout.ts](../../src/application/sequence-layout.ts) | [label.ts](../../src/domain/label.ts) | [note-edit.ts](../../src/domain/note-edit.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-NOTE-001](#spec-note-001) | ● | ● | ● |  |  | ● |  |  | ● | 1 | 2 | 3 |  |
| [SPEC-NOTE-002](#spec-note-002) |  |  |  |  |  |  |  |  | ● |  | 2 | 3 |  |
| [SPEC-NOTE-003](#spec-note-003) |  |  |  |  |  |  | ● | ● | ● |  | 2 | 1 |  |
| [SPEC-NOTE-004](#spec-note-004) |  |  |  |  |  |  |  |  | ● |  | 2 | 1 |  |
| [SPEC-NOTE-006](#spec-note-006) |  |  |  | ● |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-NOTE-005](#spec-note-005) |  |  |  |  | ● |  |  | ● |  |  | 2 | 1 |  |

### REQUIREMENT — 要求図

<!-- matrix -->

| 仕様 | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [requirement-parser.ts](../../src/adapters/requirement-parser.ts) | [requirement-box.ts](../../src/application/requirement-box.ts) | [requirement-edit-check.ts](../../src/application/requirement-edit-check.ts) | [route-path.ts](../../src/application/route-path.ts) | [requirement-edit.ts](../../src/domain/requirement-edit.ts) | [RequirementRows.tsx](../../src/ui/RequirementRows.tsx) | [RequirementTools.tsx](../../src/ui/RequirementTools.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-REQUIREMENT-001](#spec-requirement-001) |  | ● | ● |  |  |  | ● |  |  | 1 | 1 |  |
| [SPEC-REQUIREMENT-002](#spec-requirement-002) |  | ● |  |  | ● |  |  |  |  | 1 | 1 |  |
| [SPEC-REQUIREMENT-003](#spec-requirement-003) |  |  |  |  |  | ● |  |  |  | 1 | 3 |  |
| [SPEC-REQUIREMENT-004](#spec-requirement-004) |  |  |  |  |  | ● | ● | ● |  | 1 | 2 |  |
| [SPEC-REQUIREMENT-005](#spec-requirement-005) |  |  |  |  |  | ● |  | ● |  | 2 | 2 |  |
| [SPEC-REQUIREMENT-006](#spec-requirement-006) |  |  |  | ● |  | ● |  |  |  | 4 | 4 |  |
| [SPEC-REQUIREMENT-007](#spec-requirement-007) |  | ● |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-REQUIREMENT-008](#spec-requirement-008) | ● |  |  |  |  |  |  |  |  | 1 | 1 |  |

### SWIMLANE — スイムレーン図

<!-- matrix -->

| 仕様 | [mermaid-layout.ts](../../src/adapters/mermaid-layout.ts) | [mermaid-parser.ts](../../src/adapters/mermaid-parser.ts) | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [frame-shape.ts](../../src/application/frame-shape.ts) | [swimlane-edit-check.ts](../../src/application/swimlane-edit-check.ts) | [swimlane-edit.ts](../../src/domain/swimlane-edit.ts) | [Diagram.tsx](../../src/ui/Diagram.tsx) | [FrameChoice.tsx](../../src/ui/FrameChoice.tsx) | [SwimlaneTools.tsx](../../src/ui/SwimlaneTools.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-SWIMLANE-001](#spec-swimlane-001) | ● |  |  | ● |  |  |  |  |  |  | 2 | 1 |  |
| [SPEC-SWIMLANE-002](#spec-swimlane-002) | ● |  |  |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-SWIMLANE-003](#spec-swimlane-003) |  |  |  |  |  |  |  |  | ● |  | 1 | 2 |  |
| [SPEC-SWIMLANE-004](#spec-swimlane-004) |  |  |  |  |  | ● |  | ● | ● |  | 1 | 3 |  |
| [SPEC-SWIMLANE-005](#spec-swimlane-005) |  |  |  |  |  | ● | ● |  | ● |  | 2 | 2 |  |
| [SPEC-SWIMLANE-006](#spec-swimlane-006) |  | ● |  |  |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-SWIMLANE-007](#spec-swimlane-007) |  |  |  |  | ● |  |  |  |  |  | 3 | 1 |  |
| [SPEC-SWIMLANE-008](#spec-swimlane-008) |  |  | ● |  |  |  |  |  |  |  | 1 | 1 |  |

### TIMELINE — タイムライン

<!-- matrix -->

| 仕様 | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [timeline-parser.ts](../../src/adapters/timeline-parser.ts) | [diagram-svg.ts](../../src/application/diagram-svg.ts) | [timeline-edit-check.ts](../../src/application/timeline-edit-check.ts) | [timeline-layout.ts](../../src/application/timeline-layout.ts) | [timeline-edit.ts](../../src/domain/timeline-edit.ts) | [TimelineViews.tsx](../../src/ui/TimelineViews.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-TIMELINE-001](#spec-timeline-001) |  | ● |  |  | ● |  | ● |  | 1 | 2 |  |
| [SPEC-TIMELINE-002](#spec-timeline-002) |  |  |  |  | ● |  | ● |  | 1 | 1 |  |
| [SPEC-TIMELINE-003](#spec-timeline-003) |  |  |  |  |  | ● | ● |  | 1 | 1 |  |
| [SPEC-TIMELINE-004](#spec-timeline-004) |  |  |  |  |  | ● | ● |  | 1 | 2 |  |
| [SPEC-TIMELINE-005](#spec-timeline-005) |  |  |  |  |  | ● | ● |  | 1 | 2 |  |
| [SPEC-TIMELINE-006](#spec-timeline-006) |  |  |  | ● |  | ● |  |  | 2 | 3 |  |
| [SPEC-TIMELINE-007](#spec-timeline-007) |  | ● |  |  |  |  |  |  | 1 | 1 |  |
| [SPEC-TIMELINE-008](#spec-timeline-008) | ● |  | ● |  | ● |  |  |  | 1 | 1 |  |

### USECASE — ユースケース図

<!-- matrix -->

| 仕様 | [mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [usecase-parser.ts](../../src/adapters/usecase-parser.ts) | [route-path.ts](../../src/application/route-path.ts) | [usecase-edit-check.ts](../../src/application/usecase-edit-check.ts) | [usecase-edit.ts](../../src/domain/usecase-edit.ts) | [FrameChoice.tsx](../../src/ui/FrameChoice.tsx) | [UsecaseTools.tsx](../../src/ui/UsecaseTools.tsx) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-USECASE-001](#spec-usecase-001) |  | ● |  |  |  |  |  |  | 1 | 2 |  |
| [SPEC-USECASE-002](#spec-usecase-002) |  | ● | ● |  |  |  |  |  | 1 | 1 |  |
| [SPEC-USECASE-003](#spec-usecase-003) |  |  |  |  | ● |  |  |  | 1 | 2 |  |
| [SPEC-USECASE-004](#spec-usecase-004) |  |  |  |  | ● |  | ● |  | 1 | 2 |  |
| [SPEC-USECASE-005](#spec-usecase-005) |  |  |  |  | ● | ● | ● |  | 1 | 2 |  |
| [SPEC-USECASE-006](#spec-usecase-006) |  |  |  | ● | ● |  |  |  | 4 | 2 |  |
| [SPEC-USECASE-007](#spec-usecase-007) |  | ● |  |  |  |  |  |  | 2 | 1 |  |
| [SPEC-USECASE-008](#spec-usecase-008) | ● |  |  |  |  |  |  |  | 1 | 1 |  |

### ARCH — 構造と開発

<!-- matrix -->

| 仕様 | [documents.ts](../../spec/tools/documents.ts) | [overview.ts](../../spec/tools/overview.ts) | [pages.ts](../../spec/tools/pages.ts) | [release.ts](../../spec/tools/release.ts) | [trace.ts](../../spec/tools/trace.ts) | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|
| [SPEC-ARCH-001](#spec-arch-001) |  |  |  |  |  |  |  |  | 1 |
| [SPEC-ARCH-002](#spec-arch-002) |  |  |  |  | ● | 2 |  |  |  |
| [SPEC-ARCH-003](#spec-arch-003) |  |  | ● |  |  | 1 |  |  |  |
| [SPEC-ARCH-008](#spec-arch-008) | ● |  |  |  |  | 2 |  |  |  |
| [SPEC-ARCH-009](#spec-arch-009) |  |  | ● |  |  | 2 |  |  |  |
| [SPEC-ARCH-010](#spec-arch-010) |  | ● |  |  |  | 1 |  |  |  |
| [SPEC-ARCH-004](#spec-arch-004) |  |  |  |  |  |  |  | 1 | 1 |
| [SPEC-ARCH-005](#spec-arch-005) |  |  |  |  |  |  |  |  | 1 |
| [SPEC-ARCH-006](#spec-arch-006) |  |  |  |  |  |  |  |  | 1 |
| [SPEC-ARCH-007](#spec-arch-007) |  |  |  | ● |  |  |  |  | 2 |

## 4. 実装 → 仕様

コードを変えるときに、どの仕様に影響するかを調べるための逆引き。

| ファイル | 仕様 |
|---|---|
| [spec/tools/documents.ts](../../spec/tools/documents.ts) | [SPEC-ARCH-008](#spec-arch-008) |
| [spec/tools/languages.ts](../../spec/tools/languages.ts) | [SPEC-LANG-005](#spec-lang-005) |
| [spec/tools/overview.ts](../../spec/tools/overview.ts) | [SPEC-ARCH-010](#spec-arch-010) |
| [spec/tools/pages.ts](../../spec/tools/pages.ts) | [SPEC-ARCH-003](#spec-arch-003)、[SPEC-ARCH-009](#spec-arch-009)、[SPEC-LANG-004](#spec-lang-004) |
| [spec/tools/release.ts](../../spec/tools/release.ts) | [SPEC-ARCH-007](#spec-arch-007) |
| [spec/tools/trace.ts](../../spec/tools/trace.ts) | [SPEC-ARCH-002](#spec-arch-002) |
| [src/adapters/block-parser.ts](../../src/adapters/block-parser.ts) | [SPEC-BLOCK-001](#spec-block-001)、[SPEC-BLOCK-002](#spec-block-002) |
| [src/adapters/browser-files.ts](../../src/adapters/browser-files.ts) | [SPEC-FILE-001](#spec-file-001)、[SPEC-FILE-003](#spec-file-003)、[SPEC-FILE-005](#spec-file-005)、[SPEC-FILE-006](#spec-file-006) |
| [src/adapters/c4-parser.ts](../../src/adapters/c4-parser.ts) | [SPEC-C4-001](#spec-c4-001)、[SPEC-C4-002](#spec-c4-002)、[SPEC-C4-007](#spec-c4-007)、[SPEC-C4-009](#spec-c4-009)、[SPEC-C4-010](#spec-c4-010) |
| [src/adapters/class-parser.ts](../../src/adapters/class-parser.ts) | [SPEC-CLASS-001](#spec-class-001)、[SPEC-CLASS-002](#spec-class-002)、[SPEC-CLASS-009](#spec-class-009)、[SPEC-CLASS-011](#spec-class-011)、[SPEC-NOTE-001](#spec-note-001) |
| [src/adapters/er-parser.ts](../../src/adapters/er-parser.ts) | [SPEC-ER-001](#spec-er-001)、[SPEC-ER-002](#spec-er-002) |
| [src/adapters/gantt-parser.ts](../../src/adapters/gantt-parser.ts) | [SPEC-GANTT-001](#spec-gantt-001)、[SPEC-GANTT-002](#spec-gantt-002)、[SPEC-GANTT-005](#spec-gantt-005) |
| [src/adapters/journey-parser.ts](../../src/adapters/journey-parser.ts) | [SPEC-JOURNEY-001](#spec-journey-001)、[SPEC-JOURNEY-007](#spec-journey-007) |
| [src/adapters/local-drafts.ts](../../src/adapters/local-drafts.ts) | [SPEC-FILE-008](#spec-file-008) |
| [src/adapters/local-range-use.ts](../../src/adapters/local-range-use.ts) | [SPEC-VIEW-043](#spec-view-043) |
| [src/adapters/local-settings.ts](../../src/adapters/local-settings.ts) | [SPEC-VIEW-040](#spec-view-040)、[SPEC-VIEW-042](#spec-view-042)、[SPEC-VIEW-049](#spec-view-049) |
| [src/adapters/mermaid-layout.ts](../../src/adapters/mermaid-layout.ts) | [SPEC-CLASS-002](#spec-class-002)、[SPEC-MIND-001](#spec-mind-001)、[SPEC-NOTE-001](#spec-note-001)、[SPEC-SWIMLANE-001](#spec-swimlane-001)、[SPEC-SWIMLANE-002](#spec-swimlane-002)、[SPEC-VIEW-006](#spec-view-006)、[SPEC-VIEW-007](#spec-view-007)、[SPEC-VIEW-016](#spec-view-016) |
| [src/adapters/mermaid-parser.ts](../../src/adapters/mermaid-parser.ts) | [SPEC-EDIT-017](#spec-edit-017)、[SPEC-EDIT-021](#spec-edit-021)、[SPEC-MOVE-002](#spec-move-002)、[SPEC-SWIMLANE-006](#spec-swimlane-006)、[SPEC-VIEW-002](#spec-view-002)、[SPEC-VIEW-003](#spec-view-003)、[SPEC-VIEW-006](#spec-view-006)、[SPEC-VIEW-012](#spec-view-012) |
| [src/adapters/mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [SPEC-BLOCK-008](#spec-block-008)、[SPEC-C4-008](#spec-c4-008)、[SPEC-CLASS-008](#spec-class-008)、[SPEC-ER-008](#spec-er-008)、[SPEC-EXPORT-004](#spec-export-004)、[SPEC-EXPORT-006](#spec-export-006)、[SPEC-EXPORT-011](#spec-export-011)、[SPEC-GANTT-008](#spec-gantt-008)、[SPEC-JOURNEY-008](#spec-journey-008)、[SPEC-MIND-008](#spec-mind-008)、[SPEC-REQUIREMENT-008](#spec-requirement-008)、[SPEC-SEQ-008](#spec-seq-008)、[SPEC-STATE-008](#spec-state-008)、[SPEC-SWIMLANE-008](#spec-swimlane-008)、[SPEC-TIMELINE-008](#spec-timeline-008)、[SPEC-USECASE-008](#spec-usecase-008) |
| [src/adapters/mindmap-parser.ts](../../src/adapters/mindmap-parser.ts) | [SPEC-MIND-001](#spec-mind-001) |
| [src/adapters/node-paint.ts](../../src/adapters/node-paint.ts) | [SPEC-VIEW-026](#spec-view-026)、[SPEC-VIEW-027](#spec-view-027) |
| [src/adapters/requirement-parser.ts](../../src/adapters/requirement-parser.ts) | [SPEC-REQUIREMENT-001](#spec-requirement-001)、[SPEC-REQUIREMENT-002](#spec-requirement-002)、[SPEC-REQUIREMENT-007](#spec-requirement-007) |
| [src/adapters/sequence-parser.ts](../../src/adapters/sequence-parser.ts) | [SPEC-SEQ-001](#spec-seq-001)、[SPEC-SEQ-009](#spec-seq-009) |
| [src/adapters/state-parser.ts](../../src/adapters/state-parser.ts) | [SPEC-NOTE-001](#spec-note-001)、[SPEC-STATE-001](#spec-state-001)、[SPEC-STATE-002](#spec-state-002) |
| [src/adapters/timeline-parser.ts](../../src/adapters/timeline-parser.ts) | [SPEC-TIMELINE-001](#spec-timeline-001)、[SPEC-TIMELINE-007](#spec-timeline-007) |
| [src/adapters/usecase-parser.ts](../../src/adapters/usecase-parser.ts) | [SPEC-USECASE-001](#spec-usecase-001)、[SPEC-USECASE-002](#spec-usecase-002)、[SPEC-USECASE-007](#spec-usecase-007) |
| [src/application/bar-place.ts](../../src/application/bar-place.ts) | [SPEC-VIEW-033](#spec-view-033) |
| [src/application/block-edit-check.ts](../../src/application/block-edit-check.ts) | [SPEC-BLOCK-006](#spec-block-006) |
| [src/application/block-layout.ts](../../src/application/block-layout.ts) | [SPEC-BLOCK-001](#spec-block-001)、[SPEC-BLOCK-002](#spec-block-002) |
| [src/application/c4-caption.ts](../../src/application/c4-caption.ts) | [SPEC-C4-001](#spec-c4-001)、[SPEC-C4-002](#spec-c4-002)、[SPEC-C4-008](#spec-c4-008) |
| [src/application/c4-edit-check.ts](../../src/application/c4-edit-check.ts) | [SPEC-C4-006](#spec-c4-006)、[SPEC-C4-009](#spec-c4-009)、[SPEC-C4-010](#spec-c4-010) |
| [src/application/class-box.ts](../../src/application/class-box.ts) | [SPEC-CLASS-001](#spec-class-001) |
| [src/application/class-edit-check.ts](../../src/application/class-edit-check.ts) | [SPEC-CLASS-006](#spec-class-006)、[SPEC-CLASS-009](#spec-class-009)、[SPEC-CLASS-010](#spec-class-010)、[SPEC-CLASS-011](#spec-class-011) |
| [src/application/code-problems.ts](../../src/application/code-problems.ts) | [SPEC-VSC-011](#spec-vsc-011)、[SPEC-VSC-012](#spec-vsc-012) |
| [src/application/code-ranges.ts](../../src/application/code-ranges.ts) | [SPEC-VIEW-021](#spec-view-021)、[SPEC-VIEW-022](#spec-view-022) |
| [src/application/code-target.ts](../../src/application/code-target.ts) | [SPEC-VIEW-024](#spec-view-024) |
| [src/application/connect-check.ts](../../src/application/connect-check.ts) | [SPEC-GROUP-008](#spec-group-008) |
| [src/application/decision-corners.ts](../../src/application/decision-corners.ts) | [SPEC-VIEW-038](#spec-view-038)、[SPEC-VIEW-041](#spec-view-041) |
| [src/application/decision-layout.ts](../../src/application/decision-layout.ts) | [SPEC-VIEW-038](#spec-view-038)、[SPEC-VIEW-039](#spec-view-039)、[SPEC-VIEW-041](#spec-view-041) |
| [src/application/decision-lines.ts](../../src/application/decision-lines.ts) | [SPEC-VIEW-038](#spec-view-038)、[SPEC-VIEW-039](#spec-view-039)、[SPEC-VIEW-041](#spec-view-041) |
| [src/application/diagram-svg.ts](../../src/application/diagram-svg.ts) | [SPEC-CLASS-008](#spec-class-008)、[SPEC-ER-008](#spec-er-008)、[SPEC-EXPORT-001](#spec-export-001)、[SPEC-GANTT-008](#spec-gantt-008)、[SPEC-JOURNEY-008](#spec-journey-008)、[SPEC-MIND-008](#spec-mind-008)、[SPEC-NOTE-006](#spec-note-006)、[SPEC-SEQ-014](#spec-seq-014)、[SPEC-SEQ-017](#spec-seq-017)、[SPEC-TIMELINE-008](#spec-timeline-008) |
| [src/application/diagram-view.ts](../../src/application/diagram-view.ts) | [SPEC-BLOCK-007](#spec-block-007)、[SPEC-CLASS-007](#spec-class-007)、[SPEC-ER-007](#spec-er-007)、[SPEC-GANTT-007](#spec-gantt-007)、[SPEC-MIND-007](#spec-mind-007)、[SPEC-SEQ-007](#spec-seq-007)、[SPEC-STATE-007](#spec-state-007)、[SPEC-VIEW-011](#spec-view-011)、[SPEC-VIEW-013](#spec-view-013)、[SPEC-VIEW-027](#spec-view-027) |
| [src/application/document-link.ts](../../src/application/document-link.ts) | [SPEC-VSC-004](#spec-vsc-004)、[SPEC-VSC-005](#spec-vsc-005)、[SPEC-VSC-006](#spec-vsc-006)、[SPEC-VSC-007](#spec-vsc-007)、[SPEC-VSC-008](#spec-vsc-008)、[SPEC-VSC-019](#spec-vsc-019)、[SPEC-VSC-025](#spec-vsc-025) |
| [src/application/edit-check.ts](../../src/application/edit-check.ts) | [SPEC-VIEW-026](#spec-view-026) |
| [src/application/entity-box.ts](../../src/application/entity-box.ts) | [SPEC-ER-001](#spec-er-001) |
| [src/application/er-edit-check.ts](../../src/application/er-edit-check.ts) | [SPEC-ER-006](#spec-er-006) |
| [src/application/find-text.ts](../../src/application/find-text.ts) | [SPEC-VIEW-018](#spec-view-018) |
| [src/application/frame-shape.ts](../../src/application/frame-shape.ts) | [SPEC-SWIMLANE-001](#spec-swimlane-001)、[SPEC-VIEW-016](#spec-view-016)、[SPEC-VIEW-052](#spec-view-052) |
| [src/application/gantt-edit-check.ts](../../src/application/gantt-edit-check.ts) | [SPEC-GANTT-006](#spec-gantt-006)、[SPEC-GANTT-010](#spec-gantt-010) |
| [src/application/gantt-layout.ts](../../src/application/gantt-layout.ts) | [SPEC-GANTT-001](#spec-gantt-001)、[SPEC-GANTT-004](#spec-gantt-004)、[SPEC-GANTT-009](#spec-gantt-009) |
| [src/application/gantt-shape.ts](../../src/application/gantt-shape.ts) | [SPEC-GANTT-002](#spec-gantt-002) |
| [src/application/geometry.ts](../../src/application/geometry.ts) | [SPEC-SEQ-002](#spec-seq-002)、[SPEC-VIEW-007](#spec-view-007)、[SPEC-VIEW-015](#spec-view-015) |
| [src/application/group-edit-check.ts](../../src/application/group-edit-check.ts) | [SPEC-GROUP-005](#spec-group-005) |
| [src/application/image-file.ts](../../src/application/image-file.ts) | [SPEC-EXPORT-001](#spec-export-001)、[SPEC-EXPORT-005](#spec-export-005)、[SPEC-VSC-009](#spec-vsc-009)、[SPEC-VSC-010](#spec-vsc-010) |
| [src/application/journey-edit-check.ts](../../src/application/journey-edit-check.ts) | [SPEC-JOURNEY-006](#spec-journey-006) |
| [src/application/journey-layout.ts](../../src/application/journey-layout.ts) | [SPEC-JOURNEY-001](#spec-journey-001)、[SPEC-JOURNEY-002](#spec-journey-002) |
| [src/application/line-endings.ts](../../src/application/line-endings.ts) | [SPEC-FILE-002](#spec-file-002) |
| [src/application/line-jumps.ts](../../src/application/line-jumps.ts) | [SPEC-VIEW-048](#spec-view-048) |
| [src/application/markdown-block.ts](../../src/application/markdown-block.ts) | [SPEC-VSC-014](#spec-vsc-014)、[SPEC-VSC-015](#spec-vsc-015)、[SPEC-VSC-016](#spec-vsc-016)、[SPEC-VSC-017](#spec-vsc-017)、[SPEC-VSC-018](#spec-vsc-018)、[SPEC-VSC-019](#spec-vsc-019) |
| [src/application/markdown-link.ts](../../src/application/markdown-link.ts) | [SPEC-VSC-015](#spec-vsc-015)、[SPEC-VSC-016](#spec-vsc-016)、[SPEC-VSC-017](#spec-vsc-017) |
| [src/application/mindmap-edit-check.ts](../../src/application/mindmap-edit-check.ts) | [SPEC-MIND-002](#spec-mind-002)、[SPEC-MIND-006](#spec-mind-006)、[SPEC-MIND-013](#spec-mind-013) |
| [src/application/minimap.ts](../../src/application/minimap.ts) | [SPEC-VIEW-028](#spec-view-028)、[SPEC-VIEW-029](#spec-view-029) |
| [src/application/note-check.ts](../../src/application/note-check.ts) | [SPEC-NOTE-005](#spec-note-005) |
| [src/application/one-change-check.ts](../../src/application/one-change-check.ts) | [SPEC-EDIT-015](#spec-edit-015)、[SPEC-EDIT-018](#spec-edit-018)、[SPEC-EDIT-019](#spec-edit-019)、[SPEC-EDIT-020](#spec-edit-020)、[SPEC-EDIT-023](#spec-edit-023)、[SPEC-EDIT-030](#spec-edit-030) |
| [src/application/placement.ts](../../src/application/placement.ts) | [SPEC-GROUP-011](#spec-group-011)、[SPEC-GROUP-012](#spec-group-012)、[SPEC-MOVE-002](#spec-move-002)、[SPEC-MOVE-003](#spec-move-003)、[SPEC-VIEW-017](#spec-view-017) |
| [src/application/removal-check.ts](../../src/application/removal-check.ts) | [SPEC-EDIT-013](#spec-edit-013) |
| [src/application/requirement-box.ts](../../src/application/requirement-box.ts) | [SPEC-REQUIREMENT-001](#spec-requirement-001) |
| [src/application/requirement-edit-check.ts](../../src/application/requirement-edit-check.ts) | [SPEC-REQUIREMENT-006](#spec-requirement-006) |
| [src/application/right-angle-route.ts](../../src/application/right-angle-route.ts) | [SPEC-VIEW-039](#spec-view-039) |
| [src/application/route-path.ts](../../src/application/route-path.ts) | [SPEC-CLASS-002](#spec-class-002)、[SPEC-EDIT-017](#spec-edit-017)、[SPEC-ER-002](#spec-er-002)、[SPEC-REQUIREMENT-002](#spec-requirement-002)、[SPEC-SEQ-015](#spec-seq-015)、[SPEC-USECASE-002](#spec-usecase-002)、[SPEC-VIEW-008](#spec-view-008)、[SPEC-VIEW-048](#spec-view-048) |
| [src/application/selection-name.ts](../../src/application/selection-name.ts) | [SPEC-VIEW-032](#spec-view-032) |
| [src/application/sequence-edit-check.ts](../../src/application/sequence-edit-check.ts) | [SPEC-SEQ-006](#spec-seq-006) |
| [src/application/sequence-frame-shape.ts](../../src/application/sequence-frame-shape.ts) | [SPEC-SEQ-012](#spec-seq-012) |
| [src/application/sequence-layout.ts](../../src/application/sequence-layout.ts) | [SPEC-NOTE-001](#spec-note-001)、[SPEC-SEQ-002](#spec-seq-002)、[SPEC-SEQ-009](#spec-seq-009)、[SPEC-SEQ-010](#spec-seq-010)、[SPEC-SEQ-012](#spec-seq-012)、[SPEC-SEQ-014](#spec-seq-014)、[SPEC-SEQ-022](#spec-seq-022)、[SPEC-SEQ-024](#spec-seq-024) |
| [src/application/sequence-number.ts](../../src/application/sequence-number.ts) | [SPEC-SEQ-009](#spec-seq-009) |
| [src/application/source-document.ts](../../src/application/source-document.ts) | [SPEC-VIEW-023](#spec-view-023)、[SPEC-VSC-018](#spec-vsc-018) |
| [src/application/state-edit-check.ts](../../src/application/state-edit-check.ts) | [SPEC-STATE-006](#spec-state-006) |
| [src/application/swimlane-edit-check.ts](../../src/application/swimlane-edit-check.ts) | [SPEC-SWIMLANE-007](#spec-swimlane-007) |
| [src/application/timeline-edit-check.ts](../../src/application/timeline-edit-check.ts) | [SPEC-TIMELINE-006](#spec-timeline-006) |
| [src/application/timeline-layout.ts](../../src/application/timeline-layout.ts) | [SPEC-TIMELINE-001](#spec-timeline-001)、[SPEC-TIMELINE-002](#spec-timeline-002)、[SPEC-TIMELINE-008](#spec-timeline-008) |
| [src/application/usecase-edit-check.ts](../../src/application/usecase-edit-check.ts) | [SPEC-USECASE-006](#spec-usecase-006) |
| [src/domain/activation.ts](../../src/domain/activation.ts) | [SPEC-SEQ-010](#spec-seq-010) |
| [src/domain/arrow-kind.ts](../../src/domain/arrow-kind.ts) | [SPEC-EDIT-018](#spec-edit-018)、[SPEC-EDIT-019](#spec-edit-019) |
| [src/domain/block-edit.ts](../../src/domain/block-edit.ts) | [SPEC-BLOCK-003](#spec-block-003)、[SPEC-BLOCK-004](#spec-block-004)、[SPEC-BLOCK-005](#spec-block-005)、[SPEC-BLOCK-006](#spec-block-006) |
| [src/domain/c4-boundary-edit.ts](../../src/domain/c4-boundary-edit.ts) | [SPEC-C4-009](#spec-c4-009)、[SPEC-C4-010](#spec-c4-010) |
| [src/domain/c4-edit.ts](../../src/domain/c4-edit.ts) | [SPEC-C4-003](#spec-c4-003)、[SPEC-C4-004](#spec-c4-004)、[SPEC-C4-005](#spec-c4-005)、[SPEC-C4-006](#spec-c4-006) |
| [src/domain/class-edit.ts](../../src/domain/class-edit.ts) | [SPEC-CLASS-003](#spec-class-003)、[SPEC-CLASS-004](#spec-class-004)、[SPEC-CLASS-005](#spec-class-005)、[SPEC-CLASS-006](#spec-class-006)、[SPEC-CLASS-009](#spec-class-009)、[SPEC-CLASS-010](#spec-class-010) |
| [src/domain/class-member.ts](../../src/domain/class-member.ts) | [SPEC-CLASS-010](#spec-class-010) |
| [src/domain/direction.ts](../../src/domain/direction.ts) | [SPEC-EDIT-022](#spec-edit-022)、[SPEC-EDIT-023](#spec-edit-023) |
| [src/domain/er-edit.ts](../../src/domain/er-edit.ts) | [SPEC-ER-003](#spec-er-003)、[SPEC-ER-004](#spec-er-004)、[SPEC-ER-005](#spec-er-005)、[SPEC-ER-006](#spec-er-006)、[SPEC-ER-009](#spec-er-009)、[SPEC-ER-010](#spec-er-010) |
| [src/domain/frame-connect.ts](../../src/domain/frame-connect.ts) | [SPEC-GROUP-006](#spec-group-006)、[SPEC-GROUP-008](#spec-group-008) |
| [src/domain/frame-place.ts](../../src/domain/frame-place.ts) | [SPEC-GROUP-009](#spec-group-009)、[SPEC-GROUP-010](#spec-group-010)、[SPEC-GROUP-011](#spec-group-011) |
| [src/domain/gantt-edit.ts](../../src/domain/gantt-edit.ts) | [SPEC-GANTT-003](#spec-gantt-003)、[SPEC-GANTT-004](#spec-gantt-004)、[SPEC-GANTT-006](#spec-gantt-006)、[SPEC-GANTT-010](#spec-gantt-010) |
| [src/domain/group-edit.ts](../../src/domain/group-edit.ts) | [SPEC-GROUP-001](#spec-group-001)、[SPEC-GROUP-002](#spec-group-002)、[SPEC-GROUP-003](#spec-group-003)、[SPEC-GROUP-004](#spec-group-004)、[SPEC-GROUP-005](#spec-group-005) |
| [src/domain/journey-edit.ts](../../src/domain/journey-edit.ts) | [SPEC-JOURNEY-003](#spec-journey-003)、[SPEC-JOURNEY-004](#spec-journey-004)、[SPEC-JOURNEY-005](#spec-journey-005)、[SPEC-JOURNEY-006](#spec-journey-006) |
| [src/domain/label.ts](../../src/domain/label.ts) | [SPEC-CLASS-004](#spec-class-004)、[SPEC-EDIT-001](#spec-edit-001)、[SPEC-NOTE-003](#spec-note-003)、[SPEC-SEQ-003](#spec-seq-003)、[SPEC-STATE-003](#spec-state-003) |
| [src/domain/links.ts](../../src/domain/links.ts) | [SPEC-VIEW-050](#spec-view-050) |
| [src/domain/message-arrow.ts](../../src/domain/message-arrow.ts) | [SPEC-SEQ-016](#spec-seq-016) |
| [src/domain/mindmap-edit.ts](../../src/domain/mindmap-edit.ts) | [SPEC-MIND-002](#spec-mind-002)、[SPEC-MIND-003](#spec-mind-003)、[SPEC-MIND-004](#spec-mind-004)、[SPEC-MIND-005](#spec-mind-005)、[SPEC-MIND-006](#spec-mind-006)、[SPEC-MIND-011](#spec-mind-011) |
| [src/domain/mindmap-fold.ts](../../src/domain/mindmap-fold.ts) | [SPEC-MIND-012](#spec-mind-012)、[SPEC-MIND-013](#spec-mind-013)、[SPEC-MIND-014](#spec-mind-014)、[SPEC-MIND-016](#spec-mind-016) |
| [src/domain/namespace-edit.ts](../../src/domain/namespace-edit.ts) | [SPEC-CLASS-012](#spec-class-012)、[SPEC-CLASS-013](#spec-class-013)、[SPEC-CLASS-014](#spec-class-014) |
| [src/domain/node-place.ts](../../src/domain/node-place.ts) | [SPEC-GROUP-012](#spec-group-012)、[SPEC-GROUP-013](#spec-group-013) |
| [src/domain/node-shape.ts](../../src/domain/node-shape.ts) | [SPEC-EDIT-020](#spec-edit-020)、[SPEC-EDIT-021](#spec-edit-021) |
| [src/domain/note-edit.ts](../../src/domain/note-edit.ts) | [SPEC-NOTE-003](#spec-note-003)、[SPEC-NOTE-005](#spec-note-005) |
| [src/domain/plan-edit.ts](../../src/domain/plan-edit.ts) | [SPEC-EDIT-001](#spec-edit-001)、[SPEC-EDIT-004](#spec-edit-004)、[SPEC-EDIT-005](#spec-edit-005)、[SPEC-EDIT-006](#spec-edit-006)、[SPEC-EDIT-007](#spec-edit-007)、[SPEC-EDIT-013](#spec-edit-013)、[SPEC-EDIT-026](#spec-edit-026)、[SPEC-EDIT-027](#spec-edit-027)、[SPEC-EDIT-030](#spec-edit-030)、[SPEC-MOVE-001](#spec-move-001)、[SPEC-MOVE-005](#spec-move-005) |
| [src/domain/reconnect.ts](../../src/domain/reconnect.ts) | [SPEC-EDIT-014](#spec-edit-014)、[SPEC-EDIT-015](#spec-edit-015)、[SPEC-EDIT-016](#spec-edit-016) |
| [src/domain/remove.ts](../../src/domain/remove.ts) | [SPEC-EDIT-010](#spec-edit-010)、[SPEC-GROUP-007](#spec-group-007)、[SPEC-MOVE-006](#spec-move-006) |
| [src/domain/requirement-edit.ts](../../src/domain/requirement-edit.ts) | [SPEC-REQUIREMENT-003](#spec-requirement-003)、[SPEC-REQUIREMENT-004](#spec-requirement-004)、[SPEC-REQUIREMENT-005](#spec-requirement-005)、[SPEC-REQUIREMENT-006](#spec-requirement-006) |
| [src/domain/sequence-box.ts](../../src/domain/sequence-box.ts) | [SPEC-SEQ-018](#spec-seq-018)、[SPEC-SEQ-019](#spec-seq-019)、[SPEC-SEQ-020](#spec-seq-020)、[SPEC-SEQ-023](#spec-seq-023) |
| [src/domain/sequence-edit.ts](../../src/domain/sequence-edit.ts) | [SPEC-SEQ-003](#spec-seq-003)、[SPEC-SEQ-004](#spec-seq-004)、[SPEC-SEQ-005](#spec-seq-005)、[SPEC-SEQ-006](#spec-seq-006)、[SPEC-SEQ-011](#spec-seq-011)、[SPEC-SEQ-022](#spec-seq-022)、[SPEC-SEQ-024](#spec-seq-024) |
| [src/domain/sequence-frame.ts](../../src/domain/sequence-frame.ts) | [SPEC-SEQ-006](#spec-seq-006)、[SPEC-SEQ-013](#spec-seq-013) |
| [src/domain/state-edit.ts](../../src/domain/state-edit.ts) | [SPEC-STATE-003](#spec-state-003)、[SPEC-STATE-004](#spec-state-004)、[SPEC-STATE-005](#spec-state-005)、[SPEC-STATE-006](#spec-state-006)、[SPEC-STATE-009](#spec-state-009) |
| [src/domain/swimlane-edit.ts](../../src/domain/swimlane-edit.ts) | [SPEC-SWIMLANE-004](#spec-swimlane-004)、[SPEC-SWIMLANE-005](#spec-swimlane-005) |
| [src/domain/text.ts](../../src/domain/text.ts) | [SPEC-LANG-001](#spec-lang-001)、[SPEC-LANG-003](#spec-lang-003) |
| [src/domain/timeline-edit.ts](../../src/domain/timeline-edit.ts) | [SPEC-TIMELINE-003](#spec-timeline-003)、[SPEC-TIMELINE-004](#spec-timeline-004)、[SPEC-TIMELINE-005](#spec-timeline-005)、[SPEC-TIMELINE-006](#spec-timeline-006) |
| [src/domain/usecase-edit.ts](../../src/domain/usecase-edit.ts) | [SPEC-USECASE-003](#spec-usecase-003)、[SPEC-USECASE-004](#spec-usecase-004)、[SPEC-USECASE-005](#spec-usecase-005)、[SPEC-USECASE-006](#spec-usecase-006) |
| [src/ui/App.tsx](../../src/ui/App.tsx) | [SPEC-FILE-001](#spec-file-001)、[SPEC-FILE-004](#spec-file-004)、[SPEC-FILE-005](#spec-file-005)、[SPEC-FILE-007](#spec-file-007)、[SPEC-FILE-008](#spec-file-008)、[SPEC-HIST-001](#spec-hist-001)、[SPEC-VIEW-001](#spec-view-001) |
| [src/ui/ArrowTools.tsx](../../src/ui/ArrowTools.tsx) | [SPEC-EDIT-018](#spec-edit-018) |
| [src/ui/BranchLine.tsx](../../src/ui/BranchLine.tsx) | [SPEC-MIND-009](#spec-mind-009)、[SPEC-MIND-010](#spec-mind-010) |
| [src/ui/C4BoundaryTools.tsx](../../src/ui/C4BoundaryTools.tsx) | [SPEC-C4-009](#spec-c4-009) |
| [src/ui/CodeEditor.tsx](../../src/ui/CodeEditor.tsx) | [SPEC-HIST-001](#spec-hist-001)、[SPEC-VIEW-005](#spec-view-005)、[SPEC-VIEW-012](#spec-view-012)、[SPEC-VIEW-021](#spec-view-021)、[SPEC-VIEW-023](#spec-view-023) |
| [src/ui/Diagram.tsx](../../src/ui/Diagram.tsx) | [SPEC-BLOCK-004](#spec-block-004)、[SPEC-BLOCK-005](#spec-block-005)、[SPEC-CLASS-001](#spec-class-001)、[SPEC-CLASS-002](#spec-class-002)、[SPEC-CLASS-003](#spec-class-003)、[SPEC-CLASS-004](#spec-class-004)、[SPEC-CLASS-009](#spec-class-009)、[SPEC-CLASS-010](#spec-class-010)、[SPEC-CLASS-011](#spec-class-011)、[SPEC-EDIT-001](#spec-edit-001)、[SPEC-EDIT-004](#spec-edit-004)、[SPEC-EDIT-005](#spec-edit-005)、[SPEC-EDIT-007](#spec-edit-007)、[SPEC-EDIT-008](#spec-edit-008)、[SPEC-EDIT-009](#spec-edit-009)、[SPEC-EDIT-025](#spec-edit-025)、[SPEC-EDIT-026](#spec-edit-026)、[SPEC-EDIT-027](#spec-edit-027)、[SPEC-EDIT-028](#spec-edit-028)、[SPEC-EDIT-029](#spec-edit-029)、[SPEC-EDIT-030](#spec-edit-030)、[SPEC-ER-009](#spec-er-009)、[SPEC-ER-010](#spec-er-010)、[SPEC-GANTT-003](#spec-gantt-003)、[SPEC-GANTT-004](#spec-gantt-004)、[SPEC-GROUP-001](#spec-group-001)、[SPEC-GROUP-002](#spec-group-002)、[SPEC-GROUP-003](#spec-group-003)、[SPEC-GROUP-004](#spec-group-004)、[SPEC-GROUP-006](#spec-group-006)、[SPEC-GROUP-009](#spec-group-009)、[SPEC-GROUP-011](#spec-group-011)、[SPEC-GROUP-012](#spec-group-012)、[SPEC-MIND-002](#spec-mind-002)、[SPEC-MIND-004](#spec-mind-004)、[SPEC-MIND-009](#spec-mind-009)、[SPEC-MIND-010](#spec-mind-010)、[SPEC-MIND-012](#spec-mind-012)、[SPEC-MIND-014](#spec-mind-014)、[SPEC-MOVE-001](#spec-move-001)、[SPEC-MOVE-003](#spec-move-003)、[SPEC-MOVE-004](#spec-move-004)、[SPEC-MOVE-005](#spec-move-005)、[SPEC-MOVE-007](#spec-move-007)、[SPEC-NOTE-001](#spec-note-001)、[SPEC-NOTE-002](#spec-note-002)、[SPEC-NOTE-003](#spec-note-003)、[SPEC-NOTE-004](#spec-note-004)、[SPEC-SEQ-002](#spec-seq-002)、[SPEC-SEQ-003](#spec-seq-003)、[SPEC-SEQ-004](#spec-seq-004)、[SPEC-SEQ-010](#spec-seq-010)、[SPEC-SEQ-011](#spec-seq-011)、[SPEC-SEQ-012](#spec-seq-012)、[SPEC-SEQ-013](#spec-seq-013)、[SPEC-SEQ-014](#spec-seq-014)、[SPEC-SEQ-017](#spec-seq-017)、[SPEC-SEQ-021](#spec-seq-021)、[SPEC-SEQ-023](#spec-seq-023)、[SPEC-SEQ-024](#spec-seq-024)、[SPEC-STATE-002](#spec-state-002)、[SPEC-STATE-003](#spec-state-003)、[SPEC-STATE-004](#spec-state-004)、[SPEC-STATE-009](#spec-state-009)、[SPEC-SWIMLANE-005](#spec-swimlane-005)、[SPEC-VIEW-008](#spec-view-008)、[SPEC-VIEW-009](#spec-view-009)、[SPEC-VIEW-015](#spec-view-015)、[SPEC-VIEW-016](#spec-view-016)、[SPEC-VIEW-017](#spec-view-017)、[SPEC-VIEW-018](#spec-view-018)、[SPEC-VIEW-019](#spec-view-019)、[SPEC-VIEW-020](#spec-view-020)、[SPEC-VIEW-024](#spec-view-024)、[SPEC-VIEW-025](#spec-view-025)、[SPEC-VIEW-028](#spec-view-028)、[SPEC-VIEW-031](#spec-view-031)、[SPEC-VIEW-032](#spec-view-032)、[SPEC-VIEW-033](#spec-view-033)、[SPEC-VIEW-036](#spec-view-036)、[SPEC-VIEW-044](#spec-view-044)、[SPEC-VIEW-046](#spec-view-046)、[SPEC-VIEW-050](#spec-view-050)、[SPEC-VIEW-051](#spec-view-051)、[SPEC-VIEW-053](#spec-view-053) |
| [src/ui/EdgeEnds.tsx](../../src/ui/EdgeEnds.tsx) | [SPEC-EDIT-014](#spec-edit-014)、[SPEC-EDIT-016](#spec-edit-016) |
| [src/ui/EmbeddedApp.tsx](../../src/ui/EmbeddedApp.tsx) | [SPEC-VSC-004](#spec-vsc-004)、[SPEC-VSC-005](#spec-vsc-005)、[SPEC-VSC-006](#spec-vsc-006)、[SPEC-VSC-007](#spec-vsc-007)、[SPEC-VSC-023](#spec-vsc-023)、[SPEC-VSC-025](#spec-vsc-025) |
| [src/ui/FindBar.tsx](../../src/ui/FindBar.tsx) | [SPEC-VIEW-019](#spec-view-019)、[SPEC-VIEW-020](#spec-view-020) |
| [src/ui/FrameChoice.tsx](../../src/ui/FrameChoice.tsx) | [SPEC-CLASS-012](#spec-class-012)、[SPEC-SWIMLANE-004](#spec-swimlane-004)、[SPEC-USECASE-005](#spec-usecase-005) |
| [src/ui/GanttTools.tsx](../../src/ui/GanttTools.tsx) | [SPEC-GANTT-010](#spec-gantt-010) |
| [src/ui/GanttViews.tsx](../../src/ui/GanttViews.tsx) | [SPEC-GANTT-001](#spec-gantt-001)、[SPEC-GANTT-002](#spec-gantt-002)、[SPEC-GANTT-004](#spec-gantt-004) |
| [src/ui/JourneyViews.tsx](../../src/ui/JourneyViews.tsx) | [SPEC-JOURNEY-001](#spec-journey-001)、[SPEC-JOURNEY-002](#spec-journey-002)、[SPEC-JOURNEY-003](#spec-journey-003)、[SPEC-JOURNEY-005](#spec-journey-005) |
| [src/ui/LabelField.tsx](../../src/ui/LabelField.tsx) | [SPEC-EDIT-002](#spec-edit-002)、[SPEC-EDIT-003](#spec-edit-003) |
| [src/ui/MessageLine.tsx](../../src/ui/MessageLine.tsx) | [SPEC-SEQ-021](#spec-seq-021)、[SPEC-SEQ-024](#spec-seq-024) |
| [src/ui/MessageTools.tsx](../../src/ui/MessageTools.tsx) | [SPEC-SEQ-016](#spec-seq-016) |
| [src/ui/Minimap.tsx](../../src/ui/Minimap.tsx) | [SPEC-VIEW-028](#spec-view-028)、[SPEC-VIEW-029](#spec-view-029)、[SPEC-VIEW-030](#spec-view-030) |
| [src/ui/PickSet.tsx](../../src/ui/PickSet.tsx) | [SPEC-VIEW-034](#spec-view-034) |
| [src/ui/Preview.tsx](../../src/ui/Preview.tsx) | [SPEC-EXPORT-004](#spec-export-004)、[SPEC-EXPORT-005](#spec-export-005)、[SPEC-EXPORT-006](#spec-export-006) |
| [src/ui/RequirementRows.tsx](../../src/ui/RequirementRows.tsx) | [SPEC-REQUIREMENT-001](#spec-requirement-001)、[SPEC-REQUIREMENT-004](#spec-requirement-004) |
| [src/ui/RequirementTools.tsx](../../src/ui/RequirementTools.tsx) | [SPEC-REQUIREMENT-004](#spec-requirement-004)、[SPEC-REQUIREMENT-005](#spec-requirement-005) |
| [src/ui/SelectionBar.tsx](../../src/ui/SelectionBar.tsx) | [SPEC-VIEW-032](#spec-view-032)、[SPEC-VIEW-033](#spec-view-033) |
| [src/ui/SwimlaneTools.tsx](../../src/ui/SwimlaneTools.tsx) | [SPEC-SWIMLANE-003](#spec-swimlane-003)、[SPEC-SWIMLANE-004](#spec-swimlane-004)、[SPEC-SWIMLANE-005](#spec-swimlane-005) |
| [src/ui/TimelineViews.tsx](../../src/ui/TimelineViews.tsx) | [SPEC-TIMELINE-001](#spec-timeline-001)、[SPEC-TIMELINE-002](#spec-timeline-002)、[SPEC-TIMELINE-003](#spec-timeline-003)、[SPEC-TIMELINE-004](#spec-timeline-004)、[SPEC-TIMELINE-005](#spec-timeline-005) |
| [src/ui/Tips.tsx](../../src/ui/Tips.tsx) | [SPEC-VIEW-035](#spec-view-035) |
| [src/ui/UsecaseTools.tsx](../../src/ui/UsecaseTools.tsx) | [SPEC-USECASE-004](#spec-usecase-004)、[SPEC-USECASE-005](#spec-usecase-005) |
| [src/ui/copy-image.ts](../../src/ui/copy-image.ts) | [SPEC-EXPORT-009](#spec-export-009)、[SPEC-EXPORT-010](#spec-export-010) |
| [src/ui/diagram-keys.ts](../../src/ui/diagram-keys.ts) | [SPEC-EDIT-011](#spec-edit-011)、[SPEC-EXPORT-008](#spec-export-008)、[SPEC-HIST-002](#spec-hist-002) |
| [src/ui/download.ts](../../src/ui/download.ts) | [SPEC-EXPORT-001](#spec-export-001)、[SPEC-EXPORT-002](#spec-export-002)、[SPEC-EXPORT-005](#spec-export-005) |
| [src/ui/image-data.ts](../../src/ui/image-data.ts) | [SPEC-EXPORT-002](#spec-export-002)、[SPEC-EXPORT-005](#spec-export-005)、[SPEC-EXPORT-009](#spec-export-009) |
| [src/ui/language.ts](../../src/ui/language.ts) | [SPEC-LANG-001](#spec-lang-001)、[SPEC-LANG-002](#spec-lang-002) |
| [src/ui/measure.ts](../../src/ui/measure.ts) | [SPEC-MIND-001](#spec-mind-001) |
| [src/ui/use-diagram.ts](../../src/ui/use-diagram.ts) | [SPEC-CLASS-006](#spec-class-006)、[SPEC-EDIT-012](#spec-edit-012)、[SPEC-EDIT-013](#spec-edit-013)、[SPEC-EDIT-024](#spec-edit-024)、[SPEC-EDIT-026](#spec-edit-026)、[SPEC-EDIT-028](#spec-edit-028)、[SPEC-GANTT-003](#spec-gantt-003)、[SPEC-GROUP-005](#spec-group-005)、[SPEC-MIND-002](#spec-mind-002)、[SPEC-MIND-011](#spec-mind-011)、[SPEC-MIND-012](#spec-mind-012)、[SPEC-MIND-013](#spec-mind-013)、[SPEC-MIND-015](#spec-mind-015)、[SPEC-MIND-016](#spec-mind-016)、[SPEC-SEQ-006](#spec-seq-006)、[SPEC-STATE-006](#spec-state-006)、[SPEC-VIEW-004](#spec-view-004)、[SPEC-VIEW-011](#spec-view-011)、[SPEC-VIEW-012](#spec-view-012)、[SPEC-VIEW-021](#spec-view-021)、[SPEC-VIEW-023](#spec-view-023)、[SPEC-VIEW-024](#spec-view-024)、[SPEC-VIEW-025](#spec-view-025)、[SPEC-VIEW-045](#spec-view-045)、[SPEC-VIEW-047](#spec-view-047) |
| [src/ui/use-images.tsx](../../src/ui/use-images.tsx) | [SPEC-EXPORT-001](#spec-export-001)、[SPEC-EXPORT-003](#spec-export-003)、[SPEC-EXPORT-007](#spec-export-007)、[SPEC-EXPORT-009](#spec-export-009)、[SPEC-VSC-009](#spec-vsc-009)、[SPEC-VSC-010](#spec-vsc-010) |
| [src/ui/use-range.ts](../../src/ui/use-range.ts) | [SPEC-VIEW-036](#spec-view-036)、[SPEC-VIEW-037](#spec-view-037) |
| [src/vscode/extension.ts](../../src/vscode/extension.ts) | [SPEC-VSC-001](#spec-vsc-001)、[SPEC-VSC-002](#spec-vsc-002)、[SPEC-VSC-003](#spec-vsc-003)、[SPEC-VSC-006](#spec-vsc-006)、[SPEC-VSC-009](#spec-vsc-009)、[SPEC-VSC-010](#spec-vsc-010)、[SPEC-VSC-013](#spec-vsc-013)、[SPEC-VSC-014](#spec-vsc-014)、[SPEC-VSC-019](#spec-vsc-019)、[SPEC-VSC-020](#spec-vsc-020)、[SPEC-VSC-021](#spec-vsc-021)、[SPEC-VSC-022](#spec-vsc-022)、[SPEC-VSC-023](#spec-vsc-023)、[SPEC-VSC-024](#spec-vsc-024)、[SPEC-VSC-025](#spec-vsc-025)、[SPEC-VSC-026](#spec-vsc-026) |
| [src/vscode/highlight.ts](../../src/vscode/highlight.ts) | [SPEC-VIEW-022](#spec-view-022)、[SPEC-VSC-018](#spec-vsc-018) |
| [src/vscode/problems.ts](../../src/vscode/problems.ts) | [SPEC-VSC-011](#spec-vsc-011) |
