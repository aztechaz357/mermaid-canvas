<!-- spec/usdm/*.yaml と、コードの印から `just trace` で生成する。直接編集しない。 -->

# トレーサビリティマトリクス — mermaid-canvas

[English](traceability-matrix.md) | **日本語**

要求から仕様、実装、テストまでのつながりを示す。抜けや食い違いがあると CI が失敗する。

- つながりの原本: `spec/usdm/*.yaml` と、コードの `// @trace`（実装）・`// @verifies`（検証）の印
- 関連文書: [要求仕様書（USDM）](requirements-spec.ja.md)、[テスト仕様書](test-spec.ja.md)

## 1. 網羅の状況

| 対象 | 件数 | つながりあり |
|---|---|---|
| 実装済みの仕様 → テスト | 271 | 271 |
| 実装済みの仕様 → 実装（制約を除く） | 264 | 264 |
| テスト → 仕様 | 523 | 523 |
| 計画中の仕様 | 0 | — |

## 2. 要求 → 仕様 → 実装 → テスト

### VIEW — 図の表示

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-001"></a>**SPEC-VIEW-001** ブラウザ版は、残っている下書きがなければ、例の本文とその図を表示する | [App](../../src/ui/App.tsx) | [ST-VIEW-01](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-002"></a>**SPEC-VIEW-002** 本文から、ノードと矢印と、それぞれの本文中の位置を読み取る | [mermaidParser](../../src/adapters/mermaid-parser.ts) | [IT-PARSE](../../src/adapters/mermaid-parser.test.ts) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-003"></a>**SPEC-VIEW-003** ラベルは、Mermaid が図に出す文字として読む（文字参照と改行を含む） | [mermaidParser](../../src/adapters/mermaid-parser.ts) | [IT-PARSE](../../src/adapters/mermaid-parser.test.ts) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-004"></a>**SPEC-VIEW-004** 入力が `update_delay`（150 ミリ秒）の間止まったら、図を作り直す | [useDiagram](../../src/ui/use-diagram.ts) | [ST-VIEW-02](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-005"></a>**SPEC-VIEW-005** 日本語入力の変換中は図を変えず、確定した後に変える | [CodeEditor](../../src/ui/CodeEditor.tsx) | [ST-VIEW-08](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-01](requirements-spec.ja.md#view) | <a id="spec-view-006"></a>**SPEC-VIEW-006** 本文で指定した向き（TB・TD・BT・LR・RL）に並べる | [mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[mermaidParser](../../src/adapters/mermaid-parser.ts) | [IT-LAYOUT](../../src/adapters/mermaid-layout.test.ts)<br>[IT-PARSE](../../src/adapters/mermaid-parser.test.ts)<br>[IT-SAME](../../src/adapters/mermaid-layout.test.ts)<br>[ST-VIEW-03](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-007"></a>**SPEC-VIEW-007** ノードを、重ならないように自動で配置する | [mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[edgeInset](../../src/application/geometry.ts) | [IT-LAYOUT](../../src/adapters/mermaid-layout.test.ts) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-015"></a>**SPEC-VIEW-015** 四角・角丸・ひし形・丸・円柱を、それぞれの形で描く。文字ははみ出さない | [cylinderPath](../../src/application/geometry.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-EXPORT-07](../../tests/e2e/export.spec.ts)<br>[ST-VIEW-10](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-016"></a>**SPEC-VIEW-016** サブグラフと入れ子の状態を、題の付いた枠で描く。ノード・枠・矢印は、Mermaid の標準の配置で並べる | [mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[frameRects](../../src/application/frame-shape.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-FRAME](../../src/adapters/mermaid-layout.test.ts)<br>[IT-SAME](../../src/adapters/mermaid-layout.test.ts)<br>[IT-SUBGRAPH](../../src/adapters/mermaid-parser.test.ts)<br>[ST-FRAME-01](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-017"></a>**SPEC-VIEW-017** ノードを動かしたら、それを囲む枠を中身に合わせる | [wrap](../../src/application/placement.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-FRAME-01](../../tests/e2e/diagram.spec.ts)<br>[UT-FRAME](../../src/application/placement.test.ts) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-008"></a>**SPEC-VIEW-008** 矢印は角の丸い線で描き、文字は線の途中に置く | [routePath](../../src/application/route-path.ts)<br>[middleOf](../../src/application/route-path.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [UT-MIDDLE](../../src/application/route-path.test.ts)<br>[UT-PATH](../../src/application/route-path.test.ts) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-009"></a>**SPEC-VIEW-009** ノードや矢印が増減したら、図の全体が見えるように収め直す。ボタンで収めるときも、等倍より大きくせず、上の欄に重ねない | [Diagram](../../src/ui/Diagram.tsx) | [ST-BAR-10](../../tests/e2e/selection-bar.spec.ts)<br>[ST-VIEW-06](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-02](requirements-spec.ja.md#view) | <a id="spec-view-010"></a>**SPEC-VIEW-010** OS の配色が暗くても、図の背景を白くする | — | [ST-VIEW-09](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-03](requirements-spec.ja.md#view) | <a id="spec-view-011"></a>**SPEC-VIEW-011** 誤りがある間は、直近の正しい図を薄く表示する | [nextView](../../src/application/diagram-view.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [ST-VIEW-04](../../tests/e2e/diagram.spec.ts)<br>[ST-VSCODE-02](../../tests/vscode/extension.spec.ts)<br>[UT-VIEW](../../src/application/diagram-view.test.ts) | ✅ |
| [REQ-VIEW-03](requirements-spec.ja.md#view) | <a id="spec-view-012"></a>**SPEC-VIEW-012** 誤りの場所と理由を、画面の下に出す。ブラウザ版では本文に波線も引く | [mermaidParser](../../src/adapters/mermaid-parser.ts)<br>[CodeEditor](../../src/ui/CodeEditor.tsx)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-PARSE](../../src/adapters/mermaid-parser.test.ts)<br>[ST-VIEW-04](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-03](requirements-spec.ja.md#view) | <a id="spec-view-013"></a>**SPEC-VIEW-013** まだ正確に表示できない要素（ほかの形や線）があれば、知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [ST-VIEW-05](../../tests/e2e/diagram.spec.ts)<br>[UT-NOTE](../../src/application/diagram-view.test.ts) | ✅ |
| [REQ-VIEW-03](requirements-spec.ja.md#view) | <a id="spec-view-014"></a>**SPEC-VIEW-014** 表示と操作の間に、画面の内部の警告や例外を出さない | — | [ST-MOVE-10](../../tests/e2e/move.spec.ts)<br>[ST-VIEW-07](../../tests/e2e/diagram.spec.ts) | ✅ |
| [REQ-VIEW-04](requirements-spec.ja.md#view) | <a id="spec-view-018"></a>**SPEC-VIEW-018** 入れた文字を含むノードと矢印を、ノードを先に、それぞれ本文の順で見つける。大文字と小文字、全角と半角、改行の違いは区別しない | [findText](../../src/application/find-text.ts)<br>[centers](../../src/ui/Diagram.tsx) | [ST-FIND-01](../../tests/e2e/find.spec.ts)<br>[ST-FIND-04](../../tests/e2e/find.spec.ts)<br>[ST-VSCODE-33](../../tests/vscode/extension.spec.ts)<br>[UT-FIND](../../src/application/find-text.test.ts) | ✅ |
| [REQ-VIEW-04](requirements-spec.ja.md#view) | <a id="spec-view-019"></a>**SPEC-VIEW-019** 見つけたものをすべて強調し、件数と今の番号を出す。「次へ」「前へ」で、読める大きさにして中央に出し、端まで行くと反対の端へ回る。なければ知らせる | [centers](../../src/ui/Diagram.tsx)<br>[FindBar](../../src/ui/FindBar.tsx) | [ST-FIND-01](../../tests/e2e/find.spec.ts)<br>[ST-FIND-02](../../tests/e2e/find.spec.ts)<br>[ST-FIND-04](../../tests/e2e/find.spec.ts)<br>[ST-VSCODE-33](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VIEW-04](requirements-spec.ja.md#view) | <a id="spec-view-020"></a>**SPEC-VIEW-020** 検索を閉じると、強調が消える。検索では、本文・選択・元に戻す履歴を変えない | [centers](../../src/ui/Diagram.tsx)<br>[FindBar](../../src/ui/FindBar.tsx) | [ST-FIND-02](../../tests/e2e/find.spec.ts)<br>[ST-FIND-03](../../tests/e2e/find.spec.ts)<br>[ST-VSCODE-33](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-021"></a>**SPEC-VIEW-021** ノード・矢印・枠・メモ・属性や操作を選ぶと、それを書いた所を強調し、見える所まで動かす。ノードが何か所にも書いてあれば、中身や名前を書いた所、なければはじめに現れた所にする。いくつも選ぶと、すべて強調し、最後に選んだ所まで動かす。選択を外すと消す | [codeRanges](../../src/application/code-ranges.ts)<br>[CodeEditor](../../src/ui/CodeEditor.tsx)<br>[](../../src/ui/use-diagram.ts) | [ST-HIGHLIGHT-01](../../tests/e2e/highlight.spec.ts)<br>[ST-HIGHLIGHT-03](../../tests/e2e/highlight.spec.ts)<br>[ST-VSCODE-34](../../tests/vscode/extension.spec.ts)<br>[UT-CODERANGE](../../src/adapters/code-ranges.test.ts) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-022"></a>**SPEC-VIEW-022** コードの強調は、図の選択と同じ色にする。明るいテーマでも暗いテーマでも同じ | [codeRanges](../../src/application/code-ranges.ts)<br>[codeHighlighter](../../src/vscode/highlight.ts) | [ST-CURSOR-01](../../tests/e2e/cursor.spec.ts)<br>[ST-HIGHLIGHT-01](../../tests/e2e/highlight.spec.ts)<br>[ST-VSCODE-34](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-36](../../tests/vscode/extension.spec.ts)<br>[UT-CODERANGE](../../src/adapters/code-ranges.test.ts) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-023"></a>**SPEC-VIEW-023** 選んでも、本文・カーソル・元に戻す履歴は変えない。本文を変えると、強調も一緒に動く。本文に誤りがある間に選んだものは、場所がずれているかもしれないので強調しない | [rangesFor](../../src/application/source-document.ts)<br>[CodeEditor](../../src/ui/CodeEditor.tsx)<br>[](../../src/ui/use-diagram.ts) | [ST-HIGHLIGHT-02](../../tests/e2e/highlight.spec.ts)<br>[ST-HIGHLIGHT-03](../../tests/e2e/highlight.spec.ts)<br>[ST-VSCODE-34](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-024"></a>**SPEC-VIEW-024** コードのカーソルの所にある要素を図で示し、その記述も強調する。どちらも、選んだものと同じ色にする。1 行にいくつもあれば、カーソルのある所か、いちばん近いものにする。コメント・空行・要素のない行では、何も示さない。要素が画面の外にあれば、大きさは変えずに、見える所まで図を動かす | [targetsAt](../../src/application/code-target.ts)<br>[](../../src/ui/Diagram.tsx)<br>[](../../src/ui/use-diagram.ts) | [ST-CURSOR-01](../../tests/e2e/cursor.spec.ts)<br>[ST-CURSOR-03](../../tests/e2e/cursor.spec.ts)<br>[ST-CURSOR-04](../../tests/e2e/cursor.spec.ts)<br>[ST-VSCODE-37](../../tests/vscode/extension.spec.ts)<br>[UT-CODETARGET](../../src/adapters/code-target.test.ts) | ✅ |
| [REQ-VIEW-05](requirements-spec.ja.md#view) | <a id="spec-view-025"></a>**SPEC-VIEW-025** コードと図の、後から操作したほうに合わせる。コードでカーソルを動かすか打つと、図の選択を外す。図で選ぶか、何もない所を押すと、カーソルの所の印を消す。本文に誤りがある間は、何も示さない | [](../../src/ui/Diagram.tsx)<br>[](../../src/ui/use-diagram.ts) | [ST-CURSOR-02](../../tests/e2e/cursor.spec.ts)<br>[ST-CURSOR-03](../../tests/e2e/cursor.spec.ts)<br>[ST-VSCODE-37](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-40](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VIEW-06](requirements-spec.ja.md#view) | <a id="spec-view-026"></a>**SPEC-VIEW-026** ノードと枠の塗り・線・文字の色を、classDef・class・:::・style から読み、SVG と PNG にも出す。優先順位は Mermaid と同じで、classDef default、付けた順のクラス、style の順に強い。塗りだけを指定し、標準の文字が読みにくくなるときは、文字を黒か白にする。選んだことは色を付けても分かり、色を出すために本文を変えない | [paintReader](../../src/adapters/node-paint.ts)<br>[isExpectedEdit](../../src/application/edit-check.ts) | [IT-COLOR](../../src/adapters/node-colors.test.ts)<br>[IT-COLORKEEP](../../src/adapters/node-colors.test.ts)<br>[IT-COLORSAME](../../src/adapters/node-colors.test.ts)<br>[IT-COLORSVG](../../src/adapters/node-colors.test.ts)<br>[ST-COLOR-01](../../tests/e2e/color.spec.ts)<br>[ST-COLOR-02](../../tests/e2e/color.spec.ts)<br>[ST-COLOR-03](../../tests/e2e/color.spec.ts)<br>[ST-VSCODE-53](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VIEW-06](requirements-spec.ja.md#view) | <a id="spec-view-027"></a>**SPEC-VIEW-027** 使う色は、16 進数、CSS の色の名前、transparent、none だけにする。url()・var()・currentColor などの値は、図に当てることも読みに行くこともせず、その前の指定を残す。使えない値、3 つの色のほかの指定、矢印の見た目の指定は、図に出ないことを知らせる | [paintReader](../../src/adapters/node-paint.ts)<br>[unsupportedNotes](../../src/application/diagram-view.ts) | [IT-COLORNOTE](../../src/adapters/node-colors.test.ts)<br>[ST-COLOR-04](../../tests/e2e/color.spec.ts)<br>[ST-VSCODE-53](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VIEW-07](requirements-spec.ja.md#view) | <a id="spec-view-028"></a>**SPEC-VIEW-028** 右下のミニマップに、図全体の形と線、今見えている範囲を縮めて出す。どの図種でも出し、ズーム・移動・図の変更に追従する。図の外を見ているときは、両方が入るようにする | [seenArea](../../src/application/minimap.ts)<br>[minimapArea](../../src/application/minimap.ts)<br>[toMinimap](../../src/ui/Diagram.tsx)<br>[Minimap](../../src/ui/Minimap.tsx) | [ST-MINIMAP-01](../../tests/e2e/minimap.spec.ts)<br>[ST-MINIMAP-04](../../tests/e2e/minimap.spec.ts)<br>[ST-VSCODE-54](../../tests/vscode/extension.spec.ts)<br>[UT-MINIMAP](../../src/application/minimap.test.ts) | ✅ |
| [REQ-VIEW-07](requirements-spec.ja.md#view) | <a id="spec-view-029"></a>**SPEC-VIEW-029** ミニマップを押すか引くと、その場所を図の中央に出す。拡大率・選択・本文は変えない | [minimapPoint](../../src/application/minimap.ts)<br>[Minimap](../../src/ui/Minimap.tsx) | [ST-MINIMAP-02](../../tests/e2e/minimap.spec.ts)<br>[ST-VSCODE-54](../../tests/vscode/extension.spec.ts)<br>[UT-MINIMAP](../../src/application/minimap.test.ts) | ✅ |
| [REQ-VIEW-07](requirements-spec.ja.md#view) | <a id="spec-view-030"></a>**SPEC-VIEW-030** ズームのボタンに並ぶボタンで、ミニマップを開閉する。はじめは閉じておき、閉じている間は図に何も重ねない。SVG と PNG には含めない | [Minimap](../../src/ui/Minimap.tsx) | [ST-MINIMAP-03](../../tests/e2e/minimap.spec.ts)<br>[ST-MINIMAP-05](../../tests/e2e/minimap.spec.ts)<br>[ST-MINIMAP-06](../../tests/e2e/minimap.spec.ts) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-031"></a>**SPEC-VIEW-031** 図の上の欄は、図に足す操作と、図全体への操作に分けて出す。選択を変えても、上の欄のボタンは増減せず、位置も動かない | [boxOf](../../src/ui/Diagram.tsx) | [ST-BAR-01](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-08](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-09](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-10](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-11](../../tests/e2e/selection-bar.spec.ts) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-032"></a>**SPEC-VIEW-032** 要素を選ぶと、選んだものの名前と、それへの操作をまとめた欄が、すぐ近くに出る。いくつも選ぶと数を出す。出たことは読み上げでも伝える。動かす間、線を引く間、文字を入れる間は隠し、選択を外すと消える | [selectionName](../../src/application/selection-name.ts)<br>[boxOf](../../src/ui/Diagram.tsx)<br>[SelectionBar](../../src/ui/SelectionBar.tsx) | [IT-SELNAME](../../src/adapters/selection-name.test.ts)<br>[ST-BAR-02](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-03](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-04](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-08](../../tests/e2e/selection-bar.spec.ts)<br>[ST-VSCODE-43](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-44](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-033"></a>**SPEC-VIEW-033** 選んだものへの操作の欄は、ほかの要素をいちばん隠さない側に出し、図の欄からはみ出さず、上の欄にも重ならない。図の欄が狭いときは、下の端に出す。Shift か Ctrl を押している間は、欄の下の要素も選べる。Escape で選択を外せる | [placeBar](../../src/application/bar-place.ts)<br>[](../../src/ui/Diagram.tsx)<br>[boxOf](../../src/ui/Diagram.tsx)<br>[SelectionBar](../../src/ui/SelectionBar.tsx) | [ST-BAR-03](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-05](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-11](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-12](../../tests/e2e/selection-bar.spec.ts)<br>[ST-BAR-13](../../tests/e2e/selection-bar.spec.ts)<br>[UT-BAR](../../src/application/bar-place.test.ts) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-034"></a>**SPEC-VIEW-034** フローチャートのノードを足すボタン、ノードの形、矢印の種類は、形や線の見本の絵を付けて選べる。今のものには印を付ける | [PickSet](../../src/ui/PickSet.tsx) | [ST-BAR-06](../../tests/e2e/selection-bar.spec.ts)<br>[ST-VSCODE-43](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-44](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VIEW-08](requirements-spec.ja.md#view) | <a id="spec-view-035"></a>**SPEC-VIEW-035** 上の欄と、選んだものへの操作の欄のボタンにマウスを重ねるか、キーボードで移ると、何をするかの短い説明が出る | [Tips](../../src/ui/Tips.tsx) | [ST-BAR-07](../../tests/e2e/selection-bar.spec.ts) | ✅ |

### EDIT — 図からの編集

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | <a id="spec-edit-001"></a>**SPEC-EDIT-001** ノードをダブルクリックしてラベルを変えると、そのラベルの範囲だけを書き換える | [encodeLabel](../../src/domain/label.ts)<br>[planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-RENAME](../../src/adapters/rename-label.test.ts)<br>[ST-FRAME-01](../../tests/e2e/diagram.spec.ts)<br>[ST-RENAME-01](../../tests/e2e/rename.spec.ts) | ✅ |
| [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | <a id="spec-edit-002"></a>**SPEC-EDIT-002** Enter か欄の外のクリックで確定し、Shift+Enter で改行し、Escape で取りやめる | [LabelField](../../src/ui/LabelField.tsx) | [ST-EDGE-04](../../tests/e2e/edge-label.spec.ts)<br>[ST-RENAME-02](../../tests/e2e/rename.spec.ts)<br>[ST-RENAME-03](../../tests/e2e/rename.spec.ts)<br>[ST-RENAME-04](../../tests/e2e/rename.spec.ts) | ✅ |
| [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | <a id="spec-edit-003"></a>**SPEC-EDIT-003** 日本語入力の変換中の Enter では、確定しない | [LabelField](../../src/ui/LabelField.tsx) | [ST-RENAME-05](../../tests/e2e/rename.spec.ts) | ✅ |
| [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | <a id="spec-edit-004"></a>**SPEC-EDIT-004** 矢印をダブルクリックして、文字を足す・変える・消す | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-EDGE](../../src/adapters/relabel-edge.test.ts)<br>[ST-EDGE-01](../../tests/e2e/edge-label.spec.ts)<br>[ST-EDGE-02](../../tests/e2e/edge-label.spec.ts)<br>[ST-EDGE-03](../../tests/e2e/edge-label.spec.ts)<br>[ST-EDGE-06](../../tests/e2e/edge-label.spec.ts) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-005"></a>**SPEC-EDIT-005** 四角・角丸・ひし形・丸・円柱のノードを足し、続けてラベルを入力できる | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-ADD](../../src/adapters/add-connect.test.ts)<br>[IT-APPEND](../../src/adapters/add-connect.test.ts)<br>[ST-ADD-01](../../tests/e2e/add-connect.spec.ts) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-006"></a>**SPEC-EDIT-006** 足すノードの ID は、本文のどこにも現れないものにする | [newNodeId](../../src/domain/plan-edit.ts) | [IT-ID](../../src/adapters/add-connect.test.ts)<br>[ST-ADD-02](../../tests/e2e/add-connect.spec.ts) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-007"></a>**SPEC-EDIT-007** ノードの端から線を引き、別のノードの上で離すと矢印でつなぐ | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-APPEND](../../src/adapters/add-connect.test.ts)<br>[IT-CONNECT](../../src/adapters/add-connect.test.ts)<br>[ST-CONNECT-01](../../tests/e2e/add-connect.spec.ts)<br>[ST-CONNECT-02](../../tests/e2e/add-connect.spec.ts) | ✅ |
| [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | <a id="spec-edit-008"></a>**SPEC-EDIT-008** 何もない場所や、引き始めたノードの上で離したときは、何もしない | [Diagram](../../src/ui/Diagram.tsx) | [ST-CONNECT-03](../../tests/e2e/add-connect.spec.ts) | ✅ |
| [REQ-EDIT-01-03](requirements-spec.ja.md#edit) | <a id="spec-edit-009"></a>**SPEC-EDIT-009** 選んだノードと矢印を、Delete・Backspace・ボタンで消す。Ctrl か Shift を押しながら選ぶと、まとめて消せる | [Diagram](../../src/ui/Diagram.tsx) | [ST-DELETE-01](../../tests/e2e/delete.spec.ts)<br>[ST-DELETE-02](../../tests/e2e/delete.spec.ts)<br>[ST-DELETE-03](../../tests/e2e/delete.spec.ts)<br>[ST-DELETE-04](../../tests/e2e/delete.spec.ts)<br>[ST-DELETE-05](../../tests/e2e/delete.spec.ts) | ✅ |
| [REQ-EDIT-01-03](requirements-spec.ja.md#edit) | <a id="spec-edit-010"></a>**SPEC-EDIT-010** ノードを消すと、つながる矢印と、それを指す書式なども消す。矢印を消しても、両端のノードは残す | [planRemoval](../../src/domain/remove.ts) | [IT-DELETE](../../src/adapters/remove.test.ts)<br>[ST-DELETE-01](../../tests/e2e/delete.spec.ts)<br>[ST-DELETE-02](../../tests/e2e/delete.spec.ts)<br>[ST-VSCODE-05](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-01-03](requirements-spec.ja.md#edit) | <a id="spec-edit-011"></a>**SPEC-EDIT-011** 文字を入力している間の Delete と Backspace では、図から消さない | [isTyping](../../src/ui/diagram-keys.ts) | [ST-DELETE-06](../../tests/e2e/delete.spec.ts) | ✅ |
| [REQ-EDIT-01-04](requirements-spec.ja.md#edit) | <a id="spec-edit-014"></a>**SPEC-EDIT-014** フローチャートとスイムレーン図で矢印を 1 本選ぶと、両端に丸が出る。丸を別のノードへ引いて離すと、その端のつなぎ先が変わり、矢印は選ばれたままになる | [planReconnect](../../src/domain/reconnect.ts)<br>[EdgeEnds](../../src/ui/EdgeEnds.tsx) | [IT-RECONNECT](../../src/adapters/reconnect.test.ts)<br>[ST-RECONNECT-01](../../tests/e2e/reconnect.spec.ts)<br>[ST-RECONNECT-03](../../tests/e2e/reconnect.spec.ts)<br>[ST-VSCODE-42](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-01-04](requirements-spec.ja.md#edit) | <a id="spec-edit-015"></a>**SPEC-EDIT-015** 矢印の種類と文字、ほかの矢印、ノードの定義と入っている枠、矢印の順番と linkStyle の対象を保つ | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planReconnect](../../src/domain/reconnect.ts) | [IT-RECONNECT](../../src/adapters/reconnect.test.ts)<br>[IT-RECONNECTALL](../../src/adapters/reconnect.test.ts)<br>[IT-RECONNECTFRAME](../../src/adapters/reconnect.test.ts)<br>[ST-RECONNECT-01](../../tests/e2e/reconnect.spec.ts)<br>[ST-VSCODE-42](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-01-04](requirements-spec.ja.md#edit) | <a id="spec-edit-016"></a>**SPEC-EDIT-016** 何もない所か同じノードの上で離すか、Escape を押すと、何も変えない。安全に付け替えられないときは、理由を出して断る | [planReconnect](../../src/domain/reconnect.ts)<br>[EdgeEnds](../../src/ui/EdgeEnds.tsx) | [IT-RECONNECTALL](../../src/adapters/reconnect.test.ts)<br>[IT-RECONNECTREFUSE](../../src/adapters/reconnect.test.ts)<br>[ST-RECONNECT-02](../../tests/e2e/reconnect.spec.ts) | ✅ |
| [REQ-EDIT-01-05](requirements-spec.ja.md#edit) | <a id="spec-edit-017"></a>**SPEC-EDIT-017** 実線の矢印（-->）、点線の矢印（-.->）、太線の矢印（==>）、矢印なしの線（---、-.-、===）を、図と SVG・PNG で描き分ける | [EDGE_KINDS](../../src/adapters/mermaid-parser.ts)<br>[](../../src/application/route-path.ts) | [ST-ARROW-01](../../tests/e2e/arrow-kind.spec.ts) | ✅ |
| [REQ-EDIT-01-05](requirements-spec.ja.md#edit) | <a id="spec-edit-018"></a>**SPEC-EDIT-018** フローチャートとスイムレーン図で矢印を 1 本選ぶと、実線・点線・太線の矢印と、矢印なしの線を選べる。両端、文字とその書き方、長さ、矢印の順番、linkStyle の対象を保つ | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planArrowKind](../../src/domain/arrow-kind.ts)<br>[ArrowTools](../../src/ui/ArrowTools.tsx) | [IT-ARROWKIND](../../src/adapters/arrow-kind.test.ts)<br>[ST-ARROW-02](../../tests/e2e/arrow-kind.spec.ts)<br>[ST-ARROW-03](../../tests/e2e/arrow-kind.spec.ts)<br>[ST-VSCODE-43](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-01-05](requirements-spec.ja.md#edit) | <a id="spec-edit-019"></a>**SPEC-EDIT-019** 同じ 2 点間の複数の矢印、つながった書き方、& でまとめた書き方でも、選んだ 1 本だけを変える。安全に変えられないときは、理由を出して断る | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planArrowKind](../../src/domain/arrow-kind.ts) | [IT-ARROWKINDONE](../../src/adapters/arrow-kind.test.ts)<br>[ST-ARROW-02](../../tests/e2e/arrow-kind.spec.ts)<br>[ST-ARROW-03](../../tests/e2e/arrow-kind.spec.ts)<br>[ST-VSCODE-43](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-01-06](requirements-spec.ja.md#edit) | <a id="spec-edit-020"></a>**SPEC-EDIT-020** フローチャートとスイムレーン図でノードを 1 つ選ぶと、四角・角丸・ひし形・丸・円柱を選べる。ID・ラベル・矢印・位置・スタイルを保ち、矢印は新しい形の輪郭につなぎ直す | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planNodeShape](../../src/domain/node-shape.ts) | [IT-SHAPE](../../src/adapters/node-shape.test.ts)<br>[ST-SHAPE-01](../../tests/e2e/node-shape.spec.ts)<br>[ST-SHAPE-02](../../tests/e2e/node-shape.spec.ts)<br>[ST-SHAPE-03](../../tests/e2e/node-shape.spec.ts)<br>[ST-SHAPE-04](../../tests/e2e/node-shape.spec.ts)<br>[ST-VSCODE-44](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-01-06](requirements-spec.ja.md#edit) | <a id="spec-edit-021"></a>**SPEC-EDIT-021** 同じノードを何か所に書いてあっても、形を決めている 1 か所だけを変える。新しい括弧の中で読めなくなるラベルは、引用符で囲む。形やラベルを @{ } で書いたノードは、理由を出して断る | [toShapePlace](../../src/adapters/mermaid-parser.ts)<br>[planNodeShape](../../src/domain/node-shape.ts) | [IT-SHAPESAFE](../../src/adapters/node-shape.test.ts)<br>[ST-SHAPE-01](../../tests/e2e/node-shape.spec.ts)<br>[ST-SHAPE-03](../../tests/e2e/node-shape.spec.ts)<br>[ST-VSCODE-44](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-01-07](requirements-spec.ja.md#edit) | <a id="spec-edit-022"></a>**SPEC-EDIT-022** フローチャートとスイムレーン図では、図の上に、今の向きを示し、TB・TD・BT・LR・RL を選べる欄が出る。選ぶと、画面と SVG・PNG のノードが新しい向きに並ぶ | [directionPlace](../../src/domain/direction.ts)<br>[planDirection](../../src/domain/direction.ts) | [IT-DIRECTION](../../src/adapters/direction.test.ts)<br>[ST-DIRECTION-01](../../tests/e2e/direction.spec.ts)<br>[ST-DIRECTION-03](../../tests/e2e/direction.spec.ts)<br>[ST-DIRECTION-04](../../tests/e2e/direction.spec.ts)<br>[ST-DIRECTION-05](../../tests/e2e/direction.spec.ts)<br>[ST-VSCODE-55](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-01-07](requirements-spec.ja.md#edit) | <a id="spec-edit-023"></a>**SPEC-EDIT-023** 見出しの向きだけを書き換える。graph や flowchart の書き方、サブグラフの中の向き、そのほかの本文を保つ。見出しに向きがなければ、書き足す | [isOnlyChange](../../src/application/one-change-check.ts)<br>[planDirection](../../src/domain/direction.ts) | [IT-DIRECTIONSAFE](../../src/adapters/direction.test.ts)<br>[ST-DIRECTION-01](../../tests/e2e/direction.spec.ts)<br>[ST-DIRECTION-05](../../tests/e2e/direction.spec.ts)<br>[ST-VSCODE-55](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-01-07](requirements-spec.ja.md#edit) | <a id="spec-edit-024"></a>**SPEC-EDIT-024** 向きを変えても、手で決めた位置は消さない。そのノードを動かしていないことと、すべてを並べ直す方法を知らせる | [onSetDirection](../../src/ui/use-diagram.ts) | [ST-DIRECTION-02](../../tests/e2e/direction.spec.ts)<br>[ST-VSCODE-55](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EDIT-02](requirements-spec.ja.md#edit) | <a id="spec-edit-012"></a>**SPEC-EDIT-012** 本文に誤りがある間は、図からの編集を断り、理由を出す | [useDiagram](../../src/ui/use-diagram.ts) | [ST-ADD-03](../../tests/e2e/add-connect.spec.ts)<br>[ST-MOVE-09](../../tests/e2e/move.spec.ts)<br>[ST-RENAME-06](../../tests/e2e/rename.spec.ts) | ✅ |
| [REQ-EDIT-02](requirements-spec.ja.md#edit) | <a id="spec-edit-013"></a>**SPEC-EDIT-013** 安全に書き換えられない書き方なら、断って理由を出す | [isCleanRemoval](../../src/application/removal-check.ts)<br>[planEdit](../../src/domain/plan-edit.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-EDGE](../../src/adapters/relabel-edge.test.ts)<br>[IT-RENAME](../../src/adapters/rename-label.test.ts)<br>[ST-DELETE-07](../../tests/e2e/delete.spec.ts)<br>[ST-EDGE-05](../../tests/e2e/edge-label.spec.ts)<br>[ST-RENAME-07](../../tests/e2e/rename.spec.ts) | ✅ |

### MOVE — 配置の調整

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-001"></a>**SPEC-MOVE-001** ノードをドラッグして離すと、その位置を本文に書く。ほかのノードは動かさない | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-MOVE](../../src/adapters/move-node.test.ts)<br>[ST-MOVE-01](../../tests/e2e/move.spec.ts)<br>[ST-MOVE-02](../../tests/e2e/move.spec.ts)<br>[ST-VSCODE-05](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-002"></a>**SPEC-MOVE-002** 本文に位置が書かれたノードは、その位置に表示する | [mermaidParser](../../src/adapters/mermaid-parser.ts)<br>[placeNodes](../../src/application/placement.ts) | [IT-POS](../../src/adapters/move-node.test.ts)<br>[ST-MOVE-04](../../tests/e2e/move.spec.ts)<br>[UT-PLACE](../../src/application/placement.test.ts) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-003"></a>**SPEC-MOVE-003** 動かしている間も、つながる矢印を付いてこさせる | [placeNodes](../../src/application/placement.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-MOVE-03](../../tests/e2e/move.spec.ts)<br>[UT-PLACE](../../src/application/placement.test.ts) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-004"></a>**SPEC-MOVE-004** `min_drag`（5 px）より短い移動では、位置を書かない | [Diagram](../../src/ui/Diagram.tsx) | [ST-MOVE-08](../../tests/e2e/move.spec.ts) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-005"></a>**SPEC-MOVE-005** 決めた位置をすべて消して、自動の配置に戻せる | [planEdit](../../src/domain/plan-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-MOVE](../../src/adapters/move-node.test.ts)<br>[IT-RESET](../../src/adapters/move-node.test.ts)<br>[ST-MOVE-07](../../tests/e2e/move.spec.ts) | ✅ |
| [REQ-MOVE-01](requirements-spec.ja.md#move) | <a id="spec-move-006"></a>**SPEC-MOVE-006** ラベルを変えても位置を残し、ノードを消すと位置も消す | [planRemoval](../../src/domain/remove.ts) | [IT-DELETE](../../src/adapters/remove.test.ts)<br>[ST-DELETE-08](../../tests/e2e/delete.spec.ts)<br>[ST-MOVE-05](../../tests/e2e/move.spec.ts) | ✅ |

### HIST — 元に戻す

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-HIST-01](requirements-spec.ja.md#hist) | <a id="spec-hist-001"></a>**SPEC-HIST-001** コードの編集と図の操作を、行った順に 1 つずつ元に戻し、やり直す。どちらの側からでも同じ | [App](../../src/ui/App.tsx)<br>[CodeEditor](../../src/ui/CodeEditor.tsx) | [ST-CONNECT-04](../../tests/e2e/add-connect.spec.ts)<br>[ST-DELETE-03](../../tests/e2e/delete.spec.ts)<br>[ST-EDGE-02](../../tests/e2e/edge-label.spec.ts)<br>[ST-MOVE-06](../../tests/e2e/move.spec.ts)<br>[ST-RENAME-08](../../tests/e2e/rename.spec.ts)<br>[ST-UNDO-01](../../tests/e2e/undo.spec.ts)<br>[ST-UNDO-02](../../tests/e2e/undo.spec.ts)<br>[ST-UNDO-03](../../tests/e2e/undo.spec.ts)<br>[ST-UNDO-05](../../tests/e2e/undo.spec.ts) | ✅ |
| [REQ-HIST-01](requirements-spec.ja.md#hist) | <a id="spec-hist-002"></a>**SPEC-HIST-002** 図の文字を編集している間は、その欄の中だけで戻す | [isTyping](../../src/ui/diagram-keys.ts) | [ST-UNDO-04](../../tests/e2e/undo.spec.ts) | ✅ |

### FILE — ファイルと下書き

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-FILE-01](requirements-spec.ja.md#file) | <a id="spec-file-001"></a>**SPEC-FILE-001** ファイルを開いて上書き保存する。新しい図は、保存先を選んで保存する | [browserFiles](../../src/adapters/browser-files.ts)<br>[App](../../src/ui/App.tsx) | [ST-FILE-01](../../tests/e2e/files.spec.ts)<br>[ST-FILE-03](../../tests/e2e/files.spec.ts) | ✅ |
| [REQ-FILE-01](requirements-spec.ja.md#file) | <a id="spec-file-002"></a>**SPEC-FILE-002** 触っていない行は、改行コードと BOM を含めて元と同じまま保存する | [toEditorText](../../src/application/line-endings.ts)<br>[restoreEndings](../../src/application/line-endings.ts) | [ST-FILE-02](../../tests/e2e/files.spec.ts)<br>[UT-EOL](../../src/application/line-endings.test.ts) | ✅ |
| [REQ-FILE-01](requirements-spec.ja.md#file) | <a id="spec-file-003"></a>**SPEC-FILE-003** ファイルを直接扱えないブラウザでは、ダウンロードで保存する | [browserFiles](../../src/adapters/browser-files.ts) | [ST-FILE-09](../../tests/e2e/files.spec.ts) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-004"></a>**SPEC-FILE-004** 保存していない変更は、確かめてから捨てる | [App](../../src/ui/App.tsx) | [ST-FILE-04](../../tests/e2e/files.spec.ts)<br>[ST-FILE-05](../../tests/e2e/files.spec.ts) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-005"></a>**SPEC-FILE-005** 開いた後にほかで書き換えられたファイルは、確かめてから上書きする | [browserFiles](../../src/adapters/browser-files.ts)<br>[App](../../src/ui/App.tsx) | [ST-FILE-06](../../tests/e2e/files.spec.ts) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-006"></a>**SPEC-FILE-006** UTF-8 でないファイルは、壊さないように開くのを断る | [browserFiles](../../src/adapters/browser-files.ts) | [ST-FILE-07](../../tests/e2e/files.spec.ts) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-007"></a>**SPEC-FILE-007** 別のファイルを開いたら、前の図と履歴を残さない | [App](../../src/ui/App.tsx) | [ST-FILE-08](../../tests/e2e/files.spec.ts) | ✅ |
| [REQ-FILE-02](requirements-spec.ja.md#file) | <a id="spec-file-008"></a>**SPEC-FILE-008** 書きかけの本文は、再読み込みしても残す。下書きが壊れていても起動する | [localDrafts](../../src/adapters/local-drafts.ts)<br>[App](../../src/ui/App.tsx) | [ST-DRAFT-01](../../tests/e2e/files.spec.ts)<br>[ST-DRAFT-02](../../tests/e2e/files.spec.ts) | ✅ |

### EXPORT — 画像と、Mermaid での確認

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-001"></a>**SPEC-EXPORT-001** 今の本文の図を、見えている配置のまま SVG に書き出す。拡大や選択の状態は入れない | [toSvg](../../src/application/diagram-svg.ts)<br>[imageFileName](../../src/application/image-file.ts)<br>[download](../../src/ui/download.ts)<br>[useImages](../../src/ui/use-images.tsx) | [ST-EXPORT-01](../../tests/e2e/export.spec.ts)<br>[ST-EXPORT-03](../../tests/e2e/export.spec.ts)<br>[ST-EXPORT-04](../../tests/e2e/export.spec.ts)<br>[ST-EXPORT-06](../../tests/e2e/export.spec.ts)<br>[ST-EXPORT-07](../../tests/e2e/export.spec.ts)<br>[ST-EXPORT-08](../../tests/e2e/export.spec.ts)<br>[UT-IMAGE](../../src/application/image-file.test.ts)<br>[UT-SVG](../../src/application/diagram-svg.test.ts) | ✅ |
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-002"></a>**SPEC-EXPORT-002** PNG は、SVG の `png_scale`（2 倍）の細かさで書き出す | [download](../../src/ui/download.ts)<br>[toPng](../../src/ui/image-data.ts)<br>[imageData](../../src/ui/image-data.ts) | [ST-EXPORT-02](../../tests/e2e/export.spec.ts) | ✅ |
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-003"></a>**SPEC-EXPORT-003** 書き出せないときは、理由を出す | [useImages](../../src/ui/use-images.tsx) | [ST-EXPORT-05](../../tests/e2e/export.spec.ts)<br>[ST-VSCODE-14](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-009"></a>**SPEC-EXPORT-009** 図全体を、PNG の書き出しと同じ画像として、ファイルに保存せずにクリップボードへコピーできる。コピーしたことを知らせる | [copyImage](../../src/ui/copy-image.ts)<br>[toPng](../../src/ui/image-data.ts)<br>[useImages](../../src/ui/use-images.tsx) | [ST-COPY-01](../../tests/e2e/copy-image.spec.ts)<br>[ST-COPY-02](../../tests/e2e/copy-image.spec.ts)<br>[ST-VSCODE-62](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EXPORT-01](requirements-spec.ja.md#export) | <a id="spec-export-010"></a>**SPEC-EXPORT-010** 許可がない、対応していないなどでコピーできないときは、理由と、代わりに PNG で保存できることを出す | [copyImage](../../src/ui/copy-image.ts) | [ST-COPY-03](../../tests/e2e/copy-image.spec.ts)<br>[ST-COPY-04](../../tests/e2e/copy-image.spec.ts) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-004"></a>**SPEC-EXPORT-004** 今の本文を、本物の Mermaid で描いて表示する | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[Preview](../../src/ui/Preview.tsx) | [IT-RENDER](../../src/adapters/mermaid-renderer.test.ts)<br>[ST-PREVIEW-01](../../tests/e2e/preview.spec.ts) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-005"></a>**SPEC-EXPORT-005** その図を、SVG と PNG に書き出す | [imageFileName](../../src/application/image-file.ts)<br>[Preview](../../src/ui/Preview.tsx)<br>[download](../../src/ui/download.ts)<br>[imageData](../../src/ui/image-data.ts) | [ST-PREVIEW-02](../../tests/e2e/preview.spec.ts)<br>[UT-IMAGE](../../src/application/image-file.test.ts) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-006"></a>**SPEC-EXPORT-006** 動かした位置が反映されないときは、そのことを知らせる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[Preview](../../src/ui/Preview.tsx) | [IT-RENDER](../../src/adapters/mermaid-renderer.test.ts)<br>[ST-PREVIEW-03](../../tests/e2e/preview.spec.ts) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-007"></a>**SPEC-EXPORT-007** 本文に誤りがあれば、開かずに理由を出す | [useImages](../../src/ui/use-images.tsx) | [ST-PREVIEW-04](../../tests/e2e/preview.spec.ts)<br>[ST-VSCODE-14](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-EXPORT-02](requirements-spec.ja.md#export) | <a id="spec-export-008"></a>**SPEC-EXPORT-008** 確認の画面を開いている間のキー操作は、後ろの図に効かせない | [isCovered](../../src/ui/diagram-keys.ts) | [ST-PREVIEW-05](../../tests/e2e/preview.spec.ts)<br>[ST-VSCODE-13](../../tests/vscode/extension.spec.ts) | ✅ |

### VSC — VS Code の拡張機能

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-001"></a>**SPEC-VSC-001** .mmd か .mermaid を開くと、コードの右の列に図も開く。入力の位置はコードに残す | [openBeside](../../src/vscode/extension.ts)<br>[openDiagramOf](../../src/vscode/extension.ts) | [ST-VSCODE-01](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-013"></a>**SPEC-VSC-013** 図のタブには「図エディタ」とファイル名を出し、コードのタブと見分けられるようにする | [](../../src/vscode/extension.ts) | [ST-VSCODE-17](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-21](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-002"></a>**SPEC-VSC-002** 別のファイルやタブを選んだときも、コードは左、図は右の列に出す | [openBeside](../../src/vscode/extension.ts)<br>[openDiagramOf](../../src/vscode/extension.ts) | [ST-VSCODE-09](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-22](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-23](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-003"></a>**SPEC-VSC-003** 自動で開かない設定と、ボタンで図を開く方法を用意する。閉じた図は、そのコードに切り替えるまで開き直さない | [openDiagramOf](../../src/vscode/extension.ts) | [ST-VSCODE-07](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-10](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-22](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-004"></a>**SPEC-VSC-004** コードを変えると、図に反映する | [viewEnd](../../src/application/document-link.ts)<br>[EmbeddedApp](../../src/ui/EmbeddedApp.tsx) | [ST-VSCODE-02](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-005"></a>**SPEC-VSC-005** 図を操作すると、本文の該当箇所だけを書き換える。改行コードは変えない | [hostEnd](../../src/application/document-link.ts)<br>[positionOf](../../src/application/document-link.ts)<br>[EmbeddedApp](../../src/ui/EmbeddedApp.tsx) | [ST-VSCODE-03](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-05](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-08](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-27](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-28](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-29](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-30](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-31](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-32](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-39](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-49](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-50](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-51](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-53](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-54](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-55](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-56](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-57](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-58](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-59](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-60](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-63](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-006"></a>**SPEC-VSC-006** 図の操作を、図の画面からも 1 回ずつ元に戻し、やり直せる | [hostEnd](../../src/application/document-link.ts)<br>[EmbeddedApp](../../src/ui/EmbeddedApp.tsx)<br>[](../../src/vscode/extension.ts) | [ST-VSCODE-04](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-52](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-007"></a>**SPEC-VSC-007** 図の文字を入力している途中の Ctrl+S では、その文字も入れて保存する | [hostEnd](../../src/application/document-link.ts)<br>[EmbeddedApp](../../src/ui/EmbeddedApp.tsx) | [ST-VSCODE-06](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VSC-01](requirements-spec.ja.md#vsc) | <a id="spec-vsc-008"></a>**SPEC-VSC-008** 図の操作と本文の変更が行き違ったときは、古い位置で書き換えずに断り、今の本文の図に戻す | [hostEnd](../../src/application/document-link.ts)<br>[viewEnd](../../src/application/document-link.ts) | [UT-LINK](../../src/application/document-link.test.ts) | ✅ |
| [REQ-VSC-02](requirements-spec.ja.md#vsc) | <a id="spec-vsc-009"></a>**SPEC-VSC-009** 見えている配置のまま、SVG と PNG を選んだ場所に保存する | [imageFileName](../../src/application/image-file.ts)<br>[useImages](../../src/ui/use-images.tsx)<br>[saveImage](../../src/vscode/extension.ts) | [ST-VSCODE-11](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-12](../../tests/vscode/extension.spec.ts)<br>[UT-IMAGE](../../src/application/image-file.test.ts) | ✅ |
| [REQ-VSC-02](requirements-spec.ja.md#vsc) | <a id="spec-vsc-010"></a>**SPEC-VSC-010** 本物の Mermaid で描いた図を表示し、SVG と PNG で保存する | [imageFileName](../../src/application/image-file.ts)<br>[useImages](../../src/ui/use-images.tsx)<br>[saveImage](../../src/vscode/extension.ts) | [ST-VSCODE-13](../../tests/vscode/extension.spec.ts)<br>[UT-IMAGE](../../src/application/image-file.test.ts) | ✅ |
| [REQ-VSC-03](requirements-spec.ja.md#vsc) | <a id="spec-vsc-011"></a>**SPEC-VSC-011** 誤りのある場所に波線を引き、「問題」の一覧に理由を出す。直すか閉じると消す。図を開いていなくても働く | [codeProblems](../../src/application/code-problems.ts)<br>[watchProblems](../../src/vscode/problems.ts) | [ST-VSCODE-19](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-20](../../tests/vscode/extension.spec.ts)<br>[UT-PROBLEMS](../../src/application/code-problems.test.ts) | ✅ |
| [REQ-VSC-03](requirements-spec.ja.md#vsc) | <a id="spec-vsc-012"></a>**SPEC-VSC-012** 図にできない種類の本文は、誤りとはせず、情報として 1 つだけ知らせる。何も書いていない本文には何も出さない | [codeProblems](../../src/application/code-problems.ts) | [UT-PROBLEMS](../../src/application/code-problems.test.ts) | ✅ |
| [REQ-VSC-04](requirements-spec.ja.md#vsc) | <a id="spec-vsc-014"></a>**SPEC-VSC-014** Markdown の mermaid のブロックの上に「図エディタで開く」を出し、押すとそのブロックの図を右に開く | [mermaidBlocks](../../src/application/markdown-block.ts)<br>[blockText](../../src/application/markdown-block.ts)<br>[blockLenses](../../src/vscode/extension.ts) | [ST-VSCODE-24](../../tests/vscode/extension.spec.ts)<br>[UT-MDBLOCK](../../src/application/markdown-block.test.ts) | ✅ |
| [REQ-VSC-04](requirements-spec.ja.md#vsc) | <a id="spec-vsc-015"></a>**SPEC-VSC-015** 図を変えると、そのブロックの中だけを、字下げを保って書き換える。前後の文章やほかのブロックは変わらない | [outerEdits](../../src/application/markdown-block.ts)<br>[blockDocument](../../src/application/markdown-link.ts) | [ST-VSCODE-24](../../tests/vscode/extension.spec.ts)<br>[UT-MDEDIT](../../src/application/markdown-block.test.ts)<br>[UT-MDLINK](../../src/application/markdown-link.test.ts) | ✅ |
| [REQ-VSC-04](requirements-spec.ja.md#vsc) | <a id="spec-vsc-016"></a>**SPEC-VSC-016** 前に行が増えても、同じブロックを追いかける。ブロックが消えたら、書き換えずに理由を出す | [trackLine](../../src/application/markdown-block.ts)<br>[blockDocument](../../src/application/markdown-link.ts) | [ST-VSCODE-25](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-26](../../tests/vscode/extension.spec.ts)<br>[UT-MDLINK](../../src/application/markdown-link.test.ts)<br>[UT-MDTRACK](../../src/application/markdown-block.test.ts) | ✅ |
| [REQ-VSC-04](requirements-spec.ja.md#vsc) | <a id="spec-vsc-017"></a>**SPEC-VSC-017** 元に戻す・保存は、Markdown の文書のものを使う | [outerEdits](../../src/application/markdown-block.ts)<br>[blockDocument](../../src/application/markdown-link.ts) | [ST-VSCODE-24](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-25](../../tests/vscode/extension.spec.ts)<br>[UT-MDLINK](../../src/application/markdown-link.test.ts) | ✅ |
| [REQ-VSC-05](requirements-spec.ja.md#vsc) | <a id="spec-vsc-018"></a>**SPEC-VSC-018** 図で選ぶと、VS Code のエディタでコードを強調する。Markdown では、選んだブロックの中だけに付ける。図を閉じるか、開き直すと消す | [outerRanges](../../src/application/markdown-block.ts)<br>[rangesFor](../../src/application/source-document.ts)<br>[codeHighlighter](../../src/vscode/highlight.ts) | [ST-VSCODE-34](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-35](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-VSC-05](requirements-spec.ja.md#vsc) | <a id="spec-vsc-019"></a>**SPEC-VSC-019** VS Code のエディタでカーソルを動かすと、その所の要素を図で示す。Markdown では、開いているブロックの中にカーソルがあるときだけにする。図からの書き換えで動いたカーソルは、数えない | [isMovedInCode](../../src/application/document-link.ts)<br>[offsetOf](../../src/application/document-link.ts)<br>[innerOffset](../../src/application/markdown-block.ts)<br>[](../../src/vscode/extension.ts) | [ST-VSCODE-37](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-38](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-40](../../tests/vscode/extension.spec.ts) | ✅ |

### STATE — 状態遷移図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-001"></a>**SPEC-STATE-001** stateDiagram か stateDiagram-v2 で始まる本文から、状態と矢印と、矢印の文字を読み取る | [parseStateDiagram](../../src/adapters/state-parser.ts) | [IT-STREAD](../../src/adapters/state-diagram.test.ts)<br>[ST-STATE-01](../../tests/e2e/state.spec.ts)<br>[ST-VSCODE-15](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-002"></a>**SPEC-STATE-002** 開始・終了・分岐（choice）・分割と合流（fork・join）を、それぞれの形で表示する | [parseStateDiagram](../../src/adapters/state-parser.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-STREAD](../../src/adapters/state-diagram.test.ts)<br>[ST-STATE-01](../../tests/e2e/state.spec.ts)<br>[ST-STATE-06](../../tests/e2e/state.spec.ts) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-003"></a>**SPEC-STATE-003** 図から状態を足し、つなぎ、状態と矢印の文字を変えられる | [encodeStateLabel](../../src/domain/label.ts)<br>[planStateEdit](../../src/domain/state-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-STEDIT](../../src/adapters/state-diagram.test.ts)<br>[ST-STATE-02](../../tests/e2e/state.spec.ts)<br>[ST-STATE-04](../../tests/e2e/state.spec.ts)<br>[ST-VSCODE-15](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-004"></a>**SPEC-STATE-004** 選んだ状態を、ボタンで開始と終了につなげる | [planStateEdit](../../src/domain/state-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-STATE-03](../../tests/e2e/state.spec.ts) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-005"></a>**SPEC-STATE-005** 状態を消すと、つながる矢印とメモも消す。矢印を消しても、両端の状態は残す | [planStateEdit](../../src/domain/state-edit.ts) | [IT-STDELETE](../../src/adapters/state-diagram.test.ts)<br>[ST-STATE-04](../../tests/e2e/state.spec.ts) | ✅ |
| [REQ-STATE-01](requirements-spec.ja.md#state) | <a id="spec-state-008"></a>**SPEC-STATE-008** 本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [ST-STATE-06](../../tests/e2e/state.spec.ts) | ✅ |
| [REQ-STATE-02](requirements-spec.ja.md#state) | <a id="spec-state-006"></a>**SPEC-STATE-006** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedStateEdit](../../src/application/state-edit-check.ts)<br>[planStateEdit](../../src/domain/state-edit.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-STANY](../../src/adapters/state-diagram.test.ts)<br>[IT-STDELETE](../../src/adapters/state-diagram.test.ts)<br>[IT-STEDIT](../../src/adapters/state-diagram.test.ts)<br>[ST-STATE-05](../../tests/e2e/state.spec.ts) | ✅ |
| [REQ-STATE-02](requirements-spec.ja.md#state) | <a id="spec-state-007"></a>**SPEC-STATE-007** 履歴の状態など、まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [ST-STATE-05](../../tests/e2e/state.spec.ts) | ✅ |

### SEQ — シーケンス図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-001"></a>**SPEC-SEQ-001** sequenceDiagram で始まる本文から、参加者とメッセージを、枠の中も含めて本文の順に読み取る | [parseSequenceDiagram](../../src/adapters/sequence-parser.ts) | [IT-SQREAD](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-01](../../tests/e2e/sequence.spec.ts)<br>[ST-VSCODE-16](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-002"></a>**SPEC-SEQ-002** 参加者を左から、メッセージを上から順に、文字が重ならないように並べて表示する | [actorPath](../../src/application/geometry.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQREAD](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-01](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-06](../../tests/e2e/sequence.spec.ts)<br>[UT-SQLAYOUT](../../src/application/sequence-layout.test.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-003"></a>**SPEC-SEQ-003** 図から参加者とメッセージを足し、名前と文字を変えられる | [encodeSequenceLabel](../../src/domain/label.ts)<br>[planSequenceEdit](../../src/domain/sequence-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQEDIT](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-02](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-04](../../tests/e2e/sequence.spec.ts)<br>[ST-VSCODE-16](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-004"></a>**SPEC-SEQ-004** 図からメッセージの上下の順番と、参加者の左右の順番を変えられる | [planSequenceEdit](../../src/domain/sequence-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQMOVE](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-03](../../tests/e2e/sequence.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-005"></a>**SPEC-SEQ-005** 参加者を消すと、そのメッセージも消す。メッセージを消しても、参加者とその並びは残す | [planSequenceEdit](../../src/domain/sequence-edit.ts) | [IT-SQDELETE](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-04](../../tests/e2e/sequence.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-008"></a>**SPEC-SEQ-008** 本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [ST-SEQ-06](../../tests/e2e/sequence.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-009"></a>**SPEC-SEQ-009** autonumber で付けたメッセージの番号を、Mermaid と同じ数え方で、線の始まりに表示する | [readStatements](../../src/adapters/sequence-parser.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[numberFont](../../src/application/sequence-number.ts) | [IT-SQNUM](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-07](../../tests/e2e/sequence.spec.ts)<br>[UT-SQNUM](../../src/application/sequence-layout.test.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-010"></a>**SPEC-SEQ-010** 活性を、縦の線の上の帯として、Mermaid と同じ重ね方で表示し、矢印を帯の縁につなぐ | [layoutSequence](../../src/application/sequence-layout.ts)<br>[barsIn](../../src/domain/activation.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQACT](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-08](../../tests/e2e/sequence.spec.ts)<br>[UT-SQACT](../../src/application/sequence-layout.test.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-011"></a>**SPEC-SEQ-011** 図からメッセージに、活性の始まりと終わりを付け外しできる。始まる前に終わる活性ができるなら、理由を出す | [setActivation](../../src/domain/sequence-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQACT](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-08](../../tests/e2e/sequence.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-012"></a>**SPEC-SEQ-012** alt や loop などの枠を、中のメッセージと関係する参加者を囲み、種類・条件・区切りを付けて表示する。入れ子の内側ほど小さくし、rect は背景の色で表示する | [CUT](../../src/application/sequence-frame-shape.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQFRAME](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-09](../../tests/e2e/sequence.spec.ts)<br>[UT-SQFRAME](../../src/application/sequence-layout.test.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-013"></a>**SPEC-SEQ-013** 図で選んだメッセージを alt・opt・loop で囲める。区切りを足し、条件の文字を変え、中身を残して枠や区切りだけを外せる | [planFrameEdit](../../src/domain/sequence-frame.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-SQWRAP](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-09](../../tests/e2e/sequence.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-014"></a>**SPEC-SEQ-014** 参加者の箱・人・データベースに左から Mermaid 13 標準の塗りと線の色を割り当て、13 人目から 12 色を繰り返す。活性の帯は入れ子でも持ち主の色にする。並べ替えた後も画面・SVG・PNG で同じ順に色を付ける | [toSvg](../../src/application/diagram-svg.ts)<br>[paletteColors](../../src/application/frame-shape.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[ShapeNodeView](../../src/ui/Diagram.tsx)<br>[LifelinesView](../../src/ui/Diagram.tsx) | [ST-EXPORT-08](../../tests/e2e/export.spec.ts)<br>[ST-SEQ-10](../../tests/e2e/sequence.spec.ts)<br>[ST-VSCODE-31](../../tests/vscode/extension.spec.ts)<br>[UT-SQCOLOR](../../src/application/sequence-layout.test.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-015"></a>**SPEC-SEQ-015** 実線と破線、->>・-x・-) の先と、先のない線を、図と SVG・PNG で描き分ける。自分へのメッセージも同じ | [](../../src/application/route-path.ts) | [ST-SEQ-13](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-15](../../tests/e2e/sequence.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-016"></a>**SPEC-SEQ-016** メッセージを 1 つ選ぶと、今の種類を示す欄が出て、->>、-->>、->、-->、-x、--x、-)、--) に変えられる。送り手と受け手、文字、順番、活性の + と -、番号、枠を保つ | [planMessageArrow](../../src/domain/message-arrow.ts)<br>[MessageTools](../../src/ui/MessageTools.tsx) | [ST-SEQ-14](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-15](../../tests/e2e/sequence.spec.ts)<br>[ST-VSCODE-45](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-017"></a>**SPEC-SEQ-017** 題を図の上に表示する。box は、はじめの参加者から終わりの参加者までを囲み、見出しと色を付けて表示する。SVG・PNG も同じ | [toSvg](../../src/application/diagram-svg.ts)<br>[LifelinesView](../../src/ui/Diagram.tsx) | [IT-SQBOXREAD](../../src/adapters/sequence-box.test.ts)<br>[ST-SEQ-16](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-17](../../tests/e2e/sequence.spec.ts)<br>[UT-SQBOX](../../src/application/sequence-layout.test.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-018"></a>**SPEC-SEQ-018** 題を足し、ダブルクリックで変え、消せる | [removeTitles](../../src/domain/sequence-box.ts) | [IT-SQTITLE](../../src/adapters/sequence-box.test.ts)<br>[ST-SEQ-16](../../tests/e2e/sequence.spec.ts)<br>[ST-VSCODE-46](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-019"></a>**SPEC-SEQ-019** となり合った参加者を選んで box で囲める。見出しを変えられ、参加者・メッセージ・活性・メモを残して、囲みだけを外せる | [planBox](../../src/domain/sequence-box.ts) | [IT-SQBOX](../../src/adapters/sequence-box.test.ts)<br>[ST-SEQ-17](../../tests/e2e/sequence.spec.ts)<br>[ST-VSCODE-46](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-020"></a>**SPEC-SEQ-020** 途中で現れる参加者を囲みに入れる、離れた参加者やすでに囲まれた参加者を囲むなど、囲みの境目を壊す編集は、理由を出して断る | [planBox](../../src/domain/sequence-box.ts) | [IT-SQBOXEDGE](../../src/adapters/sequence-box.test.ts)<br>[ST-SEQ-18](../../tests/e2e/sequence.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-021"></a>**SPEC-SEQ-021** ライフラインのどの高さからでも、別の参加者のライフラインか箱まで引いて、メッセージを足せる。引いている間は、その高さに横の線が出て、受け取る参加者に印が付く。Escape を押すか何もない所で離すと、何も変えない。ライフラインに重なるメッセージ・文字・メモは、そのまま選べる | [LifelineView](../../src/ui/Diagram.tsx)<br>[MessageLine](../../src/ui/MessageLine.tsx) | [ST-SEQ-19](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-20](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-21](../../tests/e2e/sequence.spec.ts)<br>[ST-VSCODE-61](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-022"></a>**SPEC-SEQ-022** ライフラインから引いたメッセージは、枠の中も含めて、引き始めた高さに合う順番に足す。参加者の並び、ほかのメッセージ、枠、メモ、活性を保つ。保てないときは理由を出す | [messagePlaceAt](../../src/application/sequence-layout.ts)<br>[insertMessage](../../src/domain/sequence-edit.ts) | [IT-SQINSERT](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-19](../../tests/e2e/sequence.spec.ts)<br>[ST-VSCODE-61](../../tests/vscode/extension.spec.ts)<br>[UT-SQPLACE](../../src/application/sequence-layout.test.ts) | ✅ |
| [REQ-SEQ-01](requirements-spec.ja.md#seq) | <a id="spec-seq-023"></a>**SPEC-SEQ-023** 参加者をドラッグして、囲みの中で入れ替え、囲みに入れ、外へ出し、別の囲みへ移し、囲みを越えて動かせる。離すと入る囲みに印を出し、Escape でやめられる。ボタンでも、境目を 1 段ずつ越えられる。ほかの参加者・囲み・メッセージは変わらない | [stepParticipant](../../src/domain/sequence-box.ts)<br>[planBoxMove](../../src/domain/sequence-box.ts)<br>[participantDrop](../../src/ui/Diagram.tsx)<br>[isDragCancelled](../../src/ui/Diagram.tsx) | [IT-SQBOXMOVE](../../src/adapters/sequence-box.test.ts)<br>[ST-SEQ-18](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-22](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-23](../../tests/e2e/sequence.spec.ts)<br>[ST-SEQ-24](../../tests/e2e/sequence.spec.ts)<br>[ST-VSCODE-63](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SEQ-02](requirements-spec.ja.md#seq) | <a id="spec-seq-006"></a>**SPEC-SEQ-006** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedSequenceEdit](../../src/application/sequence-edit-check.ts)<br>[planSequenceEdit](../../src/domain/sequence-edit.ts)<br>[planFrameEdit](../../src/domain/sequence-frame.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-SQACT](../../src/adapters/sequence-diagram.test.ts)<br>[IT-SQANY](../../src/adapters/sequence-diagram.test.ts)<br>[IT-SQARROW](../../src/adapters/sequence-diagram.test.ts)<br>[IT-SQDELETE](../../src/adapters/sequence-diagram.test.ts)<br>[IT-SQEDIT](../../src/adapters/sequence-diagram.test.ts)<br>[IT-SQINSERT](../../src/adapters/sequence-diagram.test.ts)<br>[IT-SQMOVE](../../src/adapters/sequence-diagram.test.ts)<br>[IT-SQWRAP](../../src/adapters/sequence-diagram.test.ts)<br>[ST-SEQ-05](../../tests/e2e/sequence.spec.ts) | ✅ |
| [REQ-SEQ-02](requirements-spec.ja.md#seq) | <a id="spec-seq-007"></a>**SPEC-SEQ-007** 途中で現れる参加者など、そのまま表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [ST-SEQ-05](../../tests/e2e/sequence.spec.ts) | ✅ |

### CLASS — クラス図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-001"></a>**SPEC-CLASS-001** クラスの名前・種類・型引数・属性・操作を、区切りのある箱に並べて表示する | [parseClassDiagram](../../src/adapters/class-parser.ts)<br>[classRows](../../src/application/class-box.ts)<br>[paletteColors](../../src/application/frame-shape.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLREAD](../../src/adapters/class-diagram.test.ts)<br>[ST-CLASS-01](../../tests/e2e/class.spec.ts)<br>[UT-CLBOX](../../src/application/class-box.test.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-002"></a>**SPEC-CLASS-002** 線を、種類ごとの先の形・多重度・文字と一緒に表示し、namespace を枠で表示する | [parseClassDiagram](../../src/adapters/class-parser.ts)<br>[mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[endMarks](../../src/application/route-path.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLLAYOUT](../../src/adapters/mermaid-layout.test.ts)<br>[IT-CLREAD](../../src/adapters/class-diagram.test.ts)<br>[ST-CLASS-01](../../tests/e2e/class.spec.ts)<br>[UT-CLMARK](../../src/application/route-path.test.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-003"></a>**SPEC-CLASS-003** 図からクラスを足し、つなぎ、表示名を変えられる | [planClassEdit](../../src/domain/class-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLEDIT](../../src/adapters/class-diagram.test.ts)<br>[ST-CLASS-02](../../tests/e2e/class.spec.ts)<br>[ST-CLASS-07](../../tests/e2e/class.spec.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-004"></a>**SPEC-CLASS-004** 線の文字・種類・向きを変えられる | [relationOf](../../src/domain/class-edit.ts)<br>[planClassEdit](../../src/domain/class-edit.ts)<br>[encodeRelationLabel](../../src/domain/label.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLEDIT](../../src/adapters/class-diagram.test.ts)<br>[ST-CLASS-03](../../tests/e2e/class.spec.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-005"></a>**SPEC-CLASS-005** クラスを消すと、つながる線とメモ、空になった namespace も消す。線を消しても、両端のクラスは残す | [planClassEdit](../../src/domain/class-edit.ts) | [IT-CLREMOVE](../../src/adapters/class-diagram.test.ts)<br>[ST-CLASS-04](../../tests/e2e/class.spec.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-008"></a>**SPEC-CLASS-008** 画像に書き出せ、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [ST-CLASS-06](../../tests/e2e/class.spec.ts)<br>[ST-CLASS-15](../../tests/e2e/class.spec.ts)<br>[UT-CLSVG](../../src/application/diagram-svg.test.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-009"></a>**SPEC-CLASS-009** 属性と操作を、図から足し、変え、消せる。書いてある場所（class A { … } の中か A : …）で直す | [linesIn](../../src/adapters/class-parser.ts)<br>[isExpectedClassEdit](../../src/application/class-edit-check.ts)<br>[planClassEdit](../../src/domain/class-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-CLMEMBER](../../src/adapters/class-diagram.test.ts)<br>[ST-CLASS-08](../../tests/e2e/class.spec.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-010"></a>**SPEC-CLASS-010** 属性と操作の公開範囲（+・-・#・~）、抽象（*）、静的（$）と、同じ種類の中の並び順を変えられる | [isExpectedClassEdit](../../src/application/class-edit-check.ts)<br>[planClassEdit](../../src/domain/class-edit.ts)<br>[memberMarks](../../src/domain/class-member.ts)<br>[withVisibility](../../src/domain/class-member.ts)<br>[withClassifier](../../src/domain/class-member.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [ST-CLASS-09](../../tests/e2e/class.spec.ts)<br>[UT-CLVIS](../../src/domain/class-member.test.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-011"></a>**SPEC-CLASS-011** クラスの種類（<<interface>>）と型引数（A~T~）、線の両端の多重度を、図から付け、変え、外せる | [annotationsIn](../../src/adapters/class-parser.ts)<br>[isExpectedClassEdit](../../src/application/class-edit-check.ts)<br>[ClassRowsView](../../src/ui/Diagram.tsx) | [IT-CLDECOR](../../src/adapters/class-diagram.test.ts)<br>[ST-CLASS-10](../../tests/e2e/class.spec.ts)<br>[ST-CLASS-11](../../tests/e2e/class.spec.ts)<br>[ST-CLASS-12](../../tests/e2e/class.spec.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-012"></a>**SPEC-CLASS-012** 選んだクラスを新しい namespace で囲め、今ある namespace へ入れ、外へ出せる。namespace の中にクラスを足せる。線・メモ・属性と操作は残る | [planNamespaceEdit](../../src/domain/namespace-edit.ts)<br>[FrameChoice](../../src/ui/FrameChoice.tsx) | [IT-CLNS](../../src/adapters/class-namespace.test.ts)<br>[ST-CLASS-13](../../tests/e2e/class.spec.ts)<br>[ST-CLASS-14](../../tests/e2e/class.spec.ts)<br>[ST-CLASS-15](../../tests/e2e/class.spec.ts)<br>[ST-VSCODE-47](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-013"></a>**SPEC-CLASS-013** namespace の表示名を変えられ、クラス・線・メモを残して枠だけを外せる | [planNamespaceEdit](../../src/domain/namespace-edit.ts) | [IT-CLNSFRAME](../../src/adapters/class-namespace.test.ts)<br>[ST-CLASS-13](../../tests/e2e/class.spec.ts)<br>[ST-VSCODE-47](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-CLASS-01](requirements-spec.ja.md#class) | <a id="spec-class-014"></a>**SPEC-CLASS-014** 中の namespace がほかと同じ名前になるときと、中のクラスがほかの namespace にも書いてあるときは、枠を外さずに理由を出す | [planNamespaceEdit](../../src/domain/namespace-edit.ts) | [IT-CLNSNAME](../../src/adapters/class-namespace.test.ts)<br>[ST-CLASS-14](../../tests/e2e/class.spec.ts) | ✅ |
| [REQ-CLASS-02](requirements-spec.ja.md#class) | <a id="spec-class-006"></a>**SPEC-CLASS-006** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedClassEdit](../../src/application/class-edit-check.ts)<br>[planClassEdit](../../src/domain/class-edit.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-CLANY](../../src/adapters/class-diagram.test.ts)<br>[IT-CLREFUSE](../../src/adapters/class-diagram.test.ts)<br>[ST-CLASS-05](../../tests/e2e/class.spec.ts) | ✅ |
| [REQ-CLASS-02](requirements-spec.ja.md#class) | <a id="spec-class-007"></a>**SPEC-CLASS-007** () で書いたインターフェースなど、まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [IT-CLHIDE](../../src/adapters/class-diagram.test.ts) | ✅ |

### ER — ER 図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-001"></a>**SPEC-ER-001** エンティティを、属性の表（型・名前・キー・説明）と一緒に表示する | [parseErDiagram](../../src/adapters/er-parser.ts)<br>[entityCells](../../src/application/entity-box.ts) | [IT-ERREAD](../../src/adapters/er-diagram.test.ts)<br>[ST-ER-01](../../tests/e2e/er.spec.ts)<br>[UT-ERBOX](../../src/application/entity-box.test.ts)<br>[UT-ERSVG](../../src/application/diagram-svg.test.ts) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-002"></a>**SPEC-ER-002** 関係の線を、両端の数の記号・実線か点線・文字と一緒に表示し、subgraph を枠で表示する | [parseErDiagram](../../src/adapters/er-parser.ts)<br>[endMarks](../../src/application/route-path.ts) | [IT-ERREAD](../../src/adapters/er-diagram.test.ts)<br>[ST-ER-01](../../tests/e2e/er.spec.ts)<br>[UT-ERSVG](../../src/application/diagram-svg.test.ts) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-003"></a>**SPEC-ER-003** 図からエンティティを足し、つなぎ、表示名を変えられる | [planErEdit](../../src/domain/er-edit.ts) | [IT-EREDIT](../../src/adapters/er-diagram.test.ts)<br>[ST-ER-02](../../tests/e2e/er.spec.ts)<br>[ST-ER-06](../../tests/e2e/er.spec.ts) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-004"></a>**SPEC-ER-004** 関係の文字・両端の数・実線か点線かを変えられる | [erLine](../../src/domain/er-edit.ts)<br>[planErEdit](../../src/domain/er-edit.ts) | [IT-EREDIT](../../src/adapters/er-diagram.test.ts)<br>[ST-ER-03](../../tests/e2e/er.spec.ts) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-005"></a>**SPEC-ER-005** エンティティを消すと、つながる線と、空になった subgraph も消す。線を消しても、両端のエンティティは残す | [planErEdit](../../src/domain/er-edit.ts) | [IT-ERREMOVE](../../src/adapters/er-diagram.test.ts)<br>[ST-ER-04](../../tests/e2e/er.spec.ts) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-009"></a>**SPEC-ER-009** エンティティに属性を足し、行をダブルクリックして型・名前・キー・説明を変えられる | [addAttribute](../../src/domain/er-edit.ts)<br>[attributeEdit](../../src/domain/er-edit.ts)<br>[EntityRowsView](../../src/ui/Diagram.tsx) | [IT-ERATTR](../../src/adapters/er-diagram.test.ts)<br>[ST-ER-07](../../tests/e2e/er.spec.ts)<br>[ST-ER-08](../../tests/e2e/er.spec.ts)<br>[ST-VSCODE-30](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-010"></a>**SPEC-ER-010** エンティティ・コメント・関係を保ったまま、属性行を並べ替えたり選んだ行を消したりできる | [addAttribute](../../src/domain/er-edit.ts)<br>[attributeEdit](../../src/domain/er-edit.ts)<br>[EntityRowsView](../../src/ui/Diagram.tsx) | [IT-ERATTR](../../src/adapters/er-diagram.test.ts)<br>[ST-ER-07](../../tests/e2e/er.spec.ts) | ✅ |
| [REQ-ER-01](requirements-spec.ja.md#er) | <a id="spec-er-008"></a>**SPEC-ER-008** 画像に書き出せ、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [ST-ER-05](../../tests/e2e/er.spec.ts)<br>[UT-ERSVG](../../src/application/diagram-svg.test.ts) | ✅ |
| [REQ-ER-02](requirements-spec.ja.md#er) | <a id="spec-er-006"></a>**SPEC-ER-006** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedErEdit](../../src/application/er-edit-check.ts)<br>[attributeEdit](../../src/domain/er-edit.ts)<br>[planErEdit](../../src/domain/er-edit.ts) | [IT-ERANY](../../src/adapters/er-diagram.test.ts)<br>[IT-ERATTR](../../src/adapters/er-diagram.test.ts)<br>[IT-ERREFUSE](../../src/adapters/er-diagram.test.ts)<br>[ST-ER-07](../../tests/e2e/er.spec.ts)<br>[ST-ER-08](../../tests/e2e/er.spec.ts)<br>[ST-VSCODE-30](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-ER-02](requirements-spec.ja.md#er) | <a id="spec-er-007"></a>**SPEC-ER-007** まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [IT-ERHIDE](../../src/adapters/er-diagram.test.ts) | ✅ |

### MIND — マインドマップ

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-001"></a>**SPEC-MIND-001** 根と枝を、本物の Mermaid と同じく根を真ん中に両側へ広げて、形（四角・角丸・丸）と一緒に表示する | [engine](../../src/adapters/mermaid-layout.ts)<br>[parseMindmapDiagram](../../src/adapters/mindmap-parser.ts)<br>[shownLabel](../../src/ui/measure.ts) | [IT-MMREAD](../../src/adapters/mindmap.test.ts)<br>[ST-MIND-01](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-002"></a>**SPEC-MIND-002** 選んだ枝の下に子を、同じ段にとなりの枝を足せる。何もなければ、根を足せる | [branchText](../../src/domain/mindmap-edit.ts)<br>[planMindmapEdit](../../src/domain/mindmap-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx)<br>[onAddBranch](../../src/ui/use-diagram.ts) | [IT-MMADD](../../src/adapters/mindmap.test.ts)<br>[ST-MIND-02](../../tests/e2e/mindmap.spec.ts)<br>[ST-MIND-03](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-003"></a>**SPEC-MIND-003** 枝の文字を変えられる | [branchText](../../src/domain/mindmap-edit.ts)<br>[planMindmapEdit](../../src/domain/mindmap-edit.ts) | [IT-MMRENAME](../../src/adapters/mindmap.test.ts)<br>[ST-MIND-04](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-004"></a>**SPEC-MIND-004** 枝を、別の枝の上で離すか、その枝から線を引くと、下の枝と一緒にその下へ移せる。根は移せず、自分の下へも移せない | [planMindmapEdit](../../src/domain/mindmap-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-MMMOVE](../../src/adapters/mindmap.test.ts)<br>[ST-MIND-05](../../tests/e2e/mindmap.spec.ts)<br>[ST-MIND-09](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-009"></a>**SPEC-MIND-009** 枝から線を引いて何もない所で離すと、その枝の最後の子として新しい枝を足し、すぐ名前を入力できる | [useSprouting](../../src/ui/BranchLine.tsx)<br>[sprouts](../../src/ui/Diagram.tsx) | [ST-MIND-08](../../tests/e2e/mindmap.spec.ts)<br>[ST-VSCODE-56](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-010"></a>**SPEC-MIND-010** 線を引いている間、離すと枝が足される所では、線の先に新しい枝の形を出す。わずかに引いただけのとき、Escape でやめたとき、もとの枝やボタンの上で離したときは、何も足さず、何も移さない | [useSprouting](../../src/ui/BranchLine.tsx)<br>[BranchLine](../../src/ui/BranchLine.tsx)<br>[sprouts](../../src/ui/Diagram.tsx) | [ST-MIND-09](../../tests/e2e/mindmap.spec.ts)<br>[ST-MIND-10](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-011"></a>**SPEC-MIND-011** 親と子など、選んだ 2 つの枝の場所を入れ替えられる。文字・形・アイコン・クラスは枝と一緒に移り、下の枝はもとの場所に残る。入れ替えた後も、2 つを選んだままにする | [planMindmapEdit](../../src/domain/mindmap-edit.ts)<br>[onSwapBranches](../../src/ui/use-diagram.ts) | [IT-MMSWAP](../../src/adapters/mindmap.test.ts)<br>[ST-MIND-11](../../tests/e2e/mindmap.spec.ts)<br>[ST-MIND-12](../../tests/e2e/mindmap.spec.ts)<br>[ST-VSCODE-57](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-005"></a>**SPEC-MIND-005** 枝を消すと、下の枝も消える。根は消せない | [planMindmapEdit](../../src/domain/mindmap-edit.ts) | [IT-MMREMOVE](../../src/adapters/mindmap.test.ts)<br>[ST-MIND-06](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-01](requirements-spec.ja.md#mind) | <a id="spec-mind-008"></a>**SPEC-MIND-008** 画像に書き出せ、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [ST-MIND-07](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-02](requirements-spec.ja.md#mind) | <a id="spec-mind-006"></a>**SPEC-MIND-006** 書いてある字下げの幅と文字を保つ。書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedMindmapEdit](../../src/application/mindmap-edit-check.ts)<br>[planMindmapEdit](../../src/domain/mindmap-edit.ts) | [IT-MMADD](../../src/adapters/mindmap.test.ts)<br>[IT-MMANY](../../src/adapters/mindmap.test.ts)<br>[IT-MMMOVE](../../src/adapters/mindmap.test.ts)<br>[IT-MMREMOVE](../../src/adapters/mindmap.test.ts)<br>[IT-MMRENAME](../../src/adapters/mindmap.test.ts)<br>[IT-MMSWAP](../../src/adapters/mindmap.test.ts)<br>[ST-MIND-02](../../tests/e2e/mindmap.spec.ts)<br>[ST-MIND-08](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-02](requirements-spec.ja.md#mind) | <a id="spec-mind-007"></a>**SPEC-MIND-007** アイコンや、雲・爆発・六角形の形など、まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [IT-MMHIDE](../../src/adapters/mindmap.test.ts)<br>[ST-MIND-01](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-03](requirements-spec.ja.md#mind) | <a id="spec-mind-012"></a>**SPEC-MIND-012** 下に枝のある枝のボタンで、下の枝をすべて隠し、もう一度押すと元に戻せる。閉じた枝には隠れている数を出し、残りの枝を並べ直す。本文と、元に戻すの履歴は変わらない | [foldBranches](../../src/domain/mindmap-fold.ts)<br>[FoldButton](../../src/ui/Diagram.tsx)<br>[](../../src/ui/use-diagram.ts) | [IT-MMFOLD](../../src/adapters/mindmap-fold.test.ts)<br>[IT-MMFOLDANY](../../src/adapters/mindmap-fold.test.ts)<br>[IT-MMFOLDNO](../../src/adapters/mindmap-fold.test.ts)<br>[ST-MIND-13](../../tests/e2e/mindmap.spec.ts)<br>[ST-VSCODE-60](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-MIND-03](requirements-spec.ja.md#mind) | <a id="spec-mind-013"></a>**SPEC-MIND-013** 閉じた枝を移す・消すと、隠れている枝も一緒に移る・消える。図から文字を変えても閉じたままで、その下に枝を足すか移すと開く | [openAbove](../../src/domain/mindmap-fold.ts)<br>[sameBranches](../../src/domain/mindmap-fold.ts) | [IT-MMFOLDOPEN](../../src/adapters/mindmap-fold.test.ts)<br>[ST-MIND-14](../../tests/e2e/mindmap.spec.ts)<br>[ST-MIND-15](../../tests/e2e/mindmap.spec.ts)<br>[ST-VSCODE-60](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-MIND-03](requirements-spec.ja.md#mind) | <a id="spec-mind-014"></a>**SPEC-MIND-014** 検索では隠れている枝も見つけ、見に行く枝が隠れていれば、その上の枝を開く | [openAbove](../../src/domain/mindmap-fold.ts)<br>[show](../../src/ui/Diagram.tsx) | [IT-MMFOLDOPEN](../../src/adapters/mindmap-fold.test.ts)<br>[ST-MIND-16](../../tests/e2e/mindmap.spec.ts) | ✅ |
| [REQ-MIND-03](requirements-spec.ja.md#mind) | <a id="spec-mind-015"></a>**SPEC-MIND-015** 見えている配置の画像は閉じたまま書き出し、本物の Mermaid で描く画像にはすべての枝を出す | [visiblePart](../../src/ui/use-diagram.ts) | [ST-MIND-17](../../tests/e2e/mindmap.spec.ts) | ✅ |

### BLOCK — ブロック図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-001"></a>**SPEC-BLOCK-001** 列数・箱の幅・空き（space）の数に従い、箱と入れ子のブロックを記述順に並べる | [parseBlockDiagram](../../src/adapters/block-parser.ts)<br>[layoutBlocks](../../src/application/block-layout.ts) | [IT-BLOCKREAD](../../src/adapters/block.test.ts)<br>[ST-BLOCK-01](../../tests/e2e/block.spec.ts)<br>[ST-VSCODE-27](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-002"></a>**SPEC-BLOCK-002** 四角・角丸・ひし形・丸・円柱と、実線・点線の矢印や線とその文字を表示する | [parseBlockDiagram](../../src/adapters/block-parser.ts)<br>[layoutBlocks](../../src/application/block-layout.ts) | [IT-BLOCKREAD](../../src/adapters/block.test.ts)<br>[ST-BLOCK-01](../../tests/e2e/block.spec.ts) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-003"></a>**SPEC-BLOCK-003** 箱を足してつなぎ、箱と線の文字や枠の題を変え、箱や線を消せる | [planBlockEdit](../../src/domain/block-edit.ts) | [IT-BLOCKEDIT](../../src/adapters/block.test.ts)<br>[ST-BLOCK-02](../../tests/e2e/block.spec.ts)<br>[ST-BLOCK-04](../../tests/e2e/block.spec.ts)<br>[ST-VSCODE-27](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-004"></a>**SPEC-BLOCK-004** 箱を隣の箱や空きと入れ替え、幅を列単位で変更できる | [planBlockEdit](../../src/domain/block-edit.ts)<br>[selectedBlock](../../src/ui/Diagram.tsx) | [IT-BLOCKEDIT](../../src/adapters/block.test.ts)<br>[ST-BLOCK-01](../../tests/e2e/block.spec.ts)<br>[ST-VSCODE-27](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-005"></a>**SPEC-BLOCK-005** 外側と入れ子の列数を個別に変更できる | [planBlockEdit](../../src/domain/block-edit.ts)<br>[selectedBlock](../../src/ui/Diagram.tsx) | [IT-BLOCKEDIT](../../src/adapters/block.test.ts)<br>[ST-BLOCK-01](../../tests/e2e/block.spec.ts) | ✅ |
| [REQ-BLOCK-01](requirements-spec.ja.md#block) | <a id="spec-block-008"></a>**SPEC-BLOCK-008** SVG と PNG に書き出し、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [ST-BLOCK-03](../../tests/e2e/block.spec.ts)<br>[ST-BLOCK-05](../../tests/e2e/block.spec.ts) | ✅ |
| [REQ-BLOCK-02](requirements-spec.ja.md#block) | <a id="spec-block-006"></a>**SPEC-BLOCK-006** 操作した箇所だけを書き換えて読み直す。安全に変更できない場合は本文を保ち、理由を示す | [isExpectedBlockEdit](../../src/application/block-edit-check.ts)<br>[planBlockEdit](../../src/domain/block-edit.ts) | [IT-BLOCKEDIT](../../src/adapters/block.test.ts)<br>[ST-BLOCK-02](../../tests/e2e/block.spec.ts)<br>[ST-BLOCK-04](../../tests/e2e/block.spec.ts)<br>[ST-VSCODE-27](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-BLOCK-02](requirements-spec.ja.md#block) | <a id="spec-block-007"></a>**SPEC-BLOCK-007** 未対応の形・線・色・Markdown の装飾があれば知らせる | [](../../src/application/diagram-view.ts) | [IT-BLOCKREAD](../../src/adapters/block.test.ts)<br>[ST-BLOCK-02](../../tests/e2e/block.spec.ts) | ✅ |

### GANTT — ガントチャート

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-001"></a>**SPEC-GANTT-001** 日付の目盛り・区分・タスクの棒・区切りの点を、本物の Mermaid と同じ日付で表示する | [parseGanttDiagram](../../src/adapters/gantt-parser.ts)<br>[layoutGantt](../../src/application/gantt-layout.ts)<br>[ChartView](../../src/ui/GanttViews.tsx)<br>[TaskView](../../src/ui/GanttViews.tsx) | [IT-GALAYOUT](../../src/adapters/gantt.test.ts)<br>[IT-GAREAD](../../src/adapters/gantt.test.ts)<br>[ST-GANTT-01](../../tests/e2e/gantt.spec.ts) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-002"></a>**SPEC-GANTT-002** done・active・crit を付けたタスクを見分けられる | [parseGanttDiagram](../../src/adapters/gantt-parser.ts)<br>[barLook](../../src/application/gantt-shape.ts)<br>[TaskView](../../src/ui/GanttViews.tsx) | [IT-GAREAD](../../src/adapters/gantt.test.ts)<br>[ST-GANTT-01](../../tests/e2e/gantt.spec.ts)<br>[ST-GANTT-11](../../tests/e2e/gantt.spec.ts) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-010"></a>**SPEC-GANTT-010** タスクを選ぶと done・active・crit が付いているかが分かり、状態ごとに付け外しできる。ほかの印・ID・日付・長さ・依存関係を保ち、同じ印を重ねて書かない | [isExpectedGanttEdit](../../src/application/gantt-edit-check.ts)<br>[planGanttEdit](../../src/domain/gantt-edit.ts)<br>[GanttTools](../../src/ui/GanttTools.tsx) | [IT-GASTATE](../../src/adapters/gantt.test.ts)<br>[ST-GANTT-11](../../tests/e2e/gantt.spec.ts)<br>[ST-GANTT-12](../../tests/e2e/gantt.spec.ts)<br>[ST-VSCODE-50](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-003"></a>**SPEC-GANTT-003** タスクを足し、名前を変え、消し、上下に動かせる。ほかのタスクや click が指しているタスクは消せない | [planGanttEdit](../../src/domain/gantt-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx)<br>[taskRows](../../src/ui/use-diagram.ts) | [IT-GATASK](../../src/adapters/gantt.test.ts)<br>[ST-GANTT-05](../../tests/e2e/gantt.spec.ts)<br>[ST-GANTT-06](../../tests/e2e/gantt.spec.ts)<br>[ST-GANTT-07](../../tests/e2e/gantt.spec.ts) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-004"></a>**SPEC-GANTT-004** 棒を引くと始まりが、右の端を引くと長さが変わる。after で決めた始まりと、until で決めた終わりは引けない | [moveTime](../../src/application/gantt-layout.ts)<br>[planGanttEdit](../../src/domain/gantt-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx)<br>[TaskView](../../src/ui/GanttViews.tsx) | [IT-GADATE](../../src/adapters/gantt.test.ts)<br>[ST-GANTT-02](../../tests/e2e/gantt.spec.ts)<br>[ST-GANTT-03](../../tests/e2e/gantt.spec.ts)<br>[ST-GANTT-04](../../tests/e2e/gantt.spec.ts) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-005"></a>**SPEC-GANTT-005** after で始まりを決めたタスクは、前のタスクに合わせて動く | [parseGanttDiagram](../../src/adapters/gantt-parser.ts) | [IT-GAREAD](../../src/adapters/gantt.test.ts)<br>[ST-GANTT-02](../../tests/e2e/gantt.spec.ts) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-009"></a>**SPEC-GANTT-009** 欄の幅に合わせて並べ、狭い欄でも文字の大きさを保つ。目盛りの文字は重ならず、書き出す画像は欄の幅によらない | [layoutGantt](../../src/application/gantt-layout.ts) | [ST-GANTT-10](../../tests/e2e/gantt.spec.ts) | ✅ |
| [REQ-GANTT-01](requirements-spec.ja.md#gantt) | <a id="spec-gantt-008"></a>**SPEC-GANTT-008** 画像に書き出せ、本物の Mermaid で描いて確かめられる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [IT-GADRAW](../../src/adapters/gantt.test.ts)<br>[ST-GANTT-08](../../tests/e2e/gantt.spec.ts)<br>[ST-GANTT-09](../../tests/e2e/gantt.spec.ts)<br>[ST-GANTT-11](../../tests/e2e/gantt.spec.ts) | ✅ |
| [REQ-GANTT-02](requirements-spec.ja.md#gantt) | <a id="spec-gantt-006"></a>**SPEC-GANTT-006** 書いてある日付の書式と長さの単位を保つ。書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedGanttEdit](../../src/application/gantt-edit-check.ts)<br>[planGanttEdit](../../src/domain/gantt-edit.ts) | [IT-GADATE](../../src/adapters/gantt.test.ts)<br>[IT-GAPROP](../../src/adapters/gantt.test.ts)<br>[IT-GASTATE](../../src/adapters/gantt.test.ts)<br>[ST-GANTT-03](../../tests/e2e/gantt.spec.ts) | ✅ |
| [REQ-GANTT-02](requirements-spec.ja.md#gantt) | <a id="spec-gantt-007"></a>**SPEC-GANTT-007** リンクや詰めた表示など、まだ表示できないものがあれば知らせる | [unsupportedNotes](../../src/application/diagram-view.ts) | [IT-GANOTE](../../src/adapters/gantt.test.ts)<br>[ST-GANTT-01](../../tests/e2e/gantt.spec.ts) | ✅ |

### LANG — 表示する言語

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-LANG-01](requirements-spec.ja.md#lang) | <a id="spec-lang-001"></a>**SPEC-LANG-001** 表示言語が日本語なら日本語、それ以外なら英語で、ボタン・知らせ・足す文字を出す。VS Code では VS Code の、ブラウザ版ではブラウザの言語に合わせる | [languageOf](../../src/domain/text.ts)<br>[useSay](../../src/ui/language.ts) | [ST-LANG-01](../../tests/e2e/language.spec.ts)<br>[ST-LANG-02](../../tests/e2e/language.spec.ts)<br>[ST-LANG-03](../../tests/e2e/language.spec.ts)<br>[ST-VSCODE-17](../../tests/vscode/extension.spec.ts)<br>[UT-LANG](../../src/domain/text.test.ts) | ✅ |
| [REQ-LANG-01](requirements-spec.ja.md#lang) | <a id="spec-lang-002"></a>**SPEC-LANG-002** 読み上げと、吹き出しの文字も、同じ言語で出す | [useSay](../../src/ui/language.ts) | [ST-LANG-01](../../tests/e2e/language.spec.ts) | ✅ |
| [REQ-LANG-01](requirements-spec.ja.md#lang) | <a id="spec-lang-003"></a>**SPEC-LANG-003** 画面に出す文字の片方の言語を書き忘れたら、検査を失敗させる | [text](../../src/domain/text.ts) | [SA-TEXT](../../tests/static/texts.test.ts) | ✅ |
| [REQ-LANG-02](requirements-spec.ja.md#lang) | <a id="spec-lang-004"></a>**SPEC-LANG-004** 文書のサイトは英語で開き、どのページにも、もう一方の言語の同じページへのリンクがある | [layout](../../spec/tools/pages.ts) | [UT-PAGELANG](../../tests/trace/pages.test.ts) | ✅ |
| [REQ-LANG-02](requirements-spec.ja.md#lang) | <a id="spec-lang-005"></a>**SPEC-LANG-005** 要求・仕様・テストの名前と、手で書く文書の、片方の言語が欠けていたら、つながりの検査を失敗させる | [findMissingWords](../../spec/tools/languages.ts)<br>[translateTests](../../spec/tools/languages.ts)<br>[findShapeDifference](../../spec/tools/languages.ts) | [UT-WORDS](../../tests/trace/languages.test.ts) | ✅ |

### C4 — C4 コンテナ図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-001"></a>**SPEC-C4-001** 人・システム・コンテナ・データベース・キューに名前・種類・技術・説明を表示する | [parseContainer](../../src/adapters/c4-parser.ts)<br>[c4Caption](../../src/application/c4-caption.ts) | [IT-CONTAINERREAD](../../src/adapters/c4.test.ts)<br>[ST-CONTAINER-01](../../tests/e2e/c4.spec.ts) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-002"></a>**SPEC-C4-002** 境界の枠で所属する要素を囲み、関係（Rel）の線・文字・技術を表示する | [parseContainer](../../src/adapters/c4-parser.ts)<br>[c4Caption](../../src/application/c4-caption.ts) | [IT-CONTAINERREAD](../../src/adapters/c4.test.ts)<br>[ST-CONTAINER-01](../../tests/e2e/c4.spec.ts) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-003"></a>**SPEC-C4-003** 境界の内外に要素を足し、つなぎ、要素や関係を消せる | [planC4Edit](../../src/domain/c4-edit.ts) | [IT-CONTAINEREDIT](../../src/adapters/c4.test.ts)<br>[ST-CONTAINER-02](../../tests/e2e/c4.spec.ts) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-004"></a>**SPEC-C4-004** 要素の名前・技術・説明を変え、省かれた技術や説明も足せる | [planC4Edit](../../src/domain/c4-edit.ts) | [IT-CONTAINEREDIT](../../src/adapters/c4.test.ts)<br>[ST-CONTAINER-01](../../tests/e2e/c4.spec.ts)<br>[ST-VSCODE-29](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-005"></a>**SPEC-C4-005** 関係の技術を保ったまま選んだ線の文字を変えられる | [planC4Edit](../../src/domain/c4-edit.ts) | [IT-CONTAINEREDIT](../../src/adapters/c4.test.ts)<br>[ST-CONTAINER-01](../../tests/e2e/c4.spec.ts) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-006"></a>**SPEC-C4-006** ほかの引数・空白・コメント・改行を保ち、安全に書き換えられないときは本文を変えず理由を示す | [isExpectedC4Edit](../../src/application/c4-edit-check.ts)<br>[planC4Edit](../../src/domain/c4-edit.ts) | [IT-CONTAINERALL](../../src/adapters/c4-boundary.test.ts)<br>[IT-CONTAINEREDIT](../../src/adapters/c4.test.ts)<br>[IT-CONTAINERNAME](../../src/adapters/c4-boundary.test.ts)<br>[IT-CONTAINERUNWRAP](../../src/adapters/c4-boundary.test.ts)<br>[IT-CONTAINERWRAP](../../src/adapters/c4-boundary.test.ts)<br>[ST-CONTAINER-02](../../tests/e2e/c4.spec.ts)<br>[ST-CONTAINER-03](../../tests/e2e/c4.spec.ts)<br>[ST-CONTAINER-06](../../tests/e2e/c4.spec.ts)<br>[ST-VSCODE-29](../../tests/vscode/extension.spec.ts)<br>[ST-VSCODE-49](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-007"></a>**SPEC-C4-007** 図に反映しない色・配置の指定や追加の欄、正確に表示できない関係を知らせる | [parseContainer](../../src/adapters/c4-parser.ts) | [IT-CONTAINERREAD](../../src/adapters/c4.test.ts)<br>[ST-CONTAINER-03](../../tests/e2e/c4.spec.ts) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-008"></a>**SPEC-C4-008** SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[c4Caption](../../src/application/c4-caption.ts) | [IT-CONTAINERREAD](../../src/adapters/c4.test.ts)<br>[ST-CONTAINER-04](../../tests/e2e/c4.spec.ts)<br>[ST-CONTAINER-05](../../tests/e2e/c4.spec.ts) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-009"></a>**SPEC-C4-009** 同じ境界にある要素を選び、新しい境界で囲んで名前を付けられる。境界の名前と種類（Boundary・Enterprise_Boundary・System_Boundary・Container_Boundary）を変えられる | [parseContainer](../../src/adapters/c4-parser.ts)<br>[isExpectedC4Edit](../../src/application/c4-edit-check.ts)<br>[planC4Boundary](../../src/domain/c4-boundary-edit.ts)<br>[C4BoundaryTools](../../src/ui/C4BoundaryTools.tsx) | [IT-CONTAINERALL](../../src/adapters/c4-boundary.test.ts)<br>[IT-CONTAINERNAME](../../src/adapters/c4-boundary.test.ts)<br>[IT-CONTAINERWRAP](../../src/adapters/c4-boundary.test.ts)<br>[ST-CONTAINER-06](../../tests/e2e/c4.spec.ts)<br>[ST-CONTAINER-07](../../tests/e2e/c4.spec.ts)<br>[ST-VSCODE-49](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-C4-01](requirements-spec.ja.md#c4) | <a id="spec-c4-010"></a>**SPEC-C4-010** 境界だけを外し、中の要素・関係・コメントを残せる。別名がぶつかるときと、境界を指す関係や色の指定があるときは、行を示して断る | [parseContainer](../../src/adapters/c4-parser.ts)<br>[isExpectedC4Edit](../../src/application/c4-edit-check.ts)<br>[planC4Boundary](../../src/domain/c4-boundary-edit.ts) | [IT-CONTAINERALL](../../src/adapters/c4-boundary.test.ts)<br>[IT-CONTAINERUNWRAP](../../src/adapters/c4-boundary.test.ts)<br>[IT-CONTAINERWRAP](../../src/adapters/c4-boundary.test.ts)<br>[ST-CONTAINER-06](../../tests/e2e/c4.spec.ts)<br>[ST-CONTAINER-07](../../tests/e2e/c4.spec.ts) | ✅ |

### GROUP — フローチャートと状態遷移図の枠

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-001"></a>**SPEC-GROUP-001** 枠を選んでいるときは、ノードや状態をその枠の中に足す | [addInside](../../src/domain/group-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-GROUP](../../src/adapters/group-edit.test.ts)<br>[ST-GROUP-01](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-02](../../tests/e2e/group.spec.ts) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-002"></a>**SPEC-GROUP-002** 選んだノードや状態を、いくつでも、新しい枠で囲める。枠の中でも同じように囲める | [planGroupEdit](../../src/domain/group-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-GROUP](../../src/adapters/group-edit.test.ts)<br>[ST-GROUP-01](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-02](../../tests/e2e/group.spec.ts) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-003"></a>**SPEC-GROUP-003** 枠だけを外せる。中身は残る | [planGroupEdit](../../src/domain/group-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-GROUP](../../src/adapters/group-edit.test.ts)<br>[ST-GROUP-01](../../tests/e2e/group.spec.ts) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-004"></a>**SPEC-GROUP-004** 枠の題を、図から変えられる | [planGroupEdit](../../src/domain/group-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-GROUP](../../src/adapters/group-edit.test.ts)<br>[ST-GROUP-01](../../tests/e2e/group.spec.ts) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-009"></a>**SPEC-GROUP-009** 状態遷移図で、状態を今ある枠の上へドラッグして離すと、その枠の中に入れる。ドラッグ中は、離すと入るいちばん内側の枠を示し、Escape でやめられる | [planFrameMove](../../src/domain/frame-place.ts)<br>[isDragCancelled](../../src/ui/Diagram.tsx) | [IT-FRAMEPLACE](../../src/adapters/frame-place.test.ts)<br>[IT-FRAMEPLACENO](../../src/adapters/frame-place.test.ts)<br>[ST-GROUP-07](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-09](../../tests/e2e/group.spec.ts)<br>[ST-VSCODE-58](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-010"></a>**SPEC-GROUP-010** 状態遷移図で、枠の中の状態を、ドラッグで別の枠へ移し、枠の外へも出せる。文字・矢印・メモ・色は変わらない | [planFrameMove](../../src/domain/frame-place.ts) | [IT-FRAMEPLACE](../../src/adapters/frame-place.test.ts)<br>[ST-GROUP-08](../../tests/e2e/group.spec.ts) | ✅ |
| [REQ-GROUP-01](requirements-spec.ja.md#group) | <a id="spec-group-011"></a>**SPEC-GROUP-011** 状態遷移図で、枠の題をドラッグすると、枠を中身ごと別の枠へ入れ、入っている枠の外へも出せる。自分とその中の枠には入らない | [liftFrame](../../src/application/placement.ts)<br>[planFrameNest](../../src/domain/frame-place.ts)<br>[isDragCancelled](../../src/ui/Diagram.tsx) | [IT-FRAMENEST](../../src/adapters/frame-nest.test.ts)<br>[IT-FRAMENESTNO](../../src/adapters/frame-nest.test.ts)<br>[ST-GROUP-10](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-11](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-12](../../tests/e2e/group.spec.ts)<br>[ST-VSCODE-59](../../tests/vscode/extension.spec.ts)<br>[UT-LIFTFRAME](../../src/application/placement.test.ts) | ✅ |
| [REQ-GROUP-02](requirements-spec.ja.md#group) | <a id="spec-group-005"></a>**SPEC-GROUP-005** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedGroupEdit](../../src/application/group-edit-check.ts)<br>[planGroupEdit](../../src/domain/group-edit.ts)<br>[useDiagram](../../src/ui/use-diagram.ts) | [IT-FRAMENESTNO](../../src/adapters/frame-nest.test.ts)<br>[IT-FRAMEPLACENO](../../src/adapters/frame-place.test.ts)<br>[IT-GROUPNO](../../src/adapters/group-edit.test.ts)<br>[ST-GROUP-03](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-09](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-12](../../tests/e2e/group.spec.ts) | ✅ |
| [REQ-GROUP-03](requirements-spec.ja.md#group) | <a id="spec-group-006"></a>**SPEC-GROUP-006** フローチャートで、枠の縁から別の枠かノードへ、またはノードから枠へ線を引くと、枠の ID を使った矢印でつなぐ。ID のない枠には、題を変えずに ID を書き足す | [nameEnds](../../src/domain/frame-connect.ts)<br>[FrameView](../../src/ui/Diagram.tsx) | [IT-FRAMEALL](../../src/adapters/frame-connect.test.ts)<br>[IT-FRAMECONNECT](../../src/adapters/frame-connect.test.ts)<br>[ST-GROUP-04](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-05](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-06](../../tests/e2e/group.spec.ts)<br>[ST-VSCODE-51](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-GROUP-03](requirements-spec.ja.md#group) | <a id="spec-group-007"></a>**SPEC-GROUP-007** 枠につないだ矢印の文字を変え、線だけを消せる。枠と中身は残り、枠の ID だけの要らない行は残さない | [planRemoval](../../src/domain/remove.ts) | [IT-FRAMELINE](../../src/adapters/frame-connect.test.ts)<br>[ST-GROUP-04](../../tests/e2e/group.spec.ts) | ✅ |
| [REQ-GROUP-03](requirements-spec.ja.md#group) | <a id="spec-group-008"></a>**SPEC-GROUP-008** どの枠を指すか決められないときと、枠とその中にあるものをつなごうとしたときは、書き換えずに理由を出す | [isExpectedConnection](../../src/application/connect-check.ts)<br>[nameEnds](../../src/domain/frame-connect.ts) | [IT-FRAMEALL](../../src/adapters/frame-connect.test.ts)<br>[IT-FRAMEREFUSE](../../src/adapters/frame-connect.test.ts)<br>[ST-GROUP-05](../../tests/e2e/group.spec.ts)<br>[ST-GROUP-06](../../tests/e2e/group.spec.ts) | ✅ |

### JOURNEY — ユーザージャーニー

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-001"></a>**SPEC-JOURNEY-001** 題・場面・作業・点数・関わる人を記述順に表示する | [parseJourneyDiagram](../../src/adapters/journey-parser.ts)<br>[layoutJourney](../../src/application/journey-layout.ts)<br>[JourneyView](../../src/ui/JourneyViews.tsx) | [IT-JOURNEYREAD](../../src/adapters/journey.test.ts)<br>[ST-JOURNEY-01](../../tests/e2e/journey.spec.ts) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-002"></a>**SPEC-JOURNEY-002** 同名の場面も別の帯に分け、点数が高いほど顔を上に置く | [layoutJourney](../../src/application/journey-layout.ts)<br>[JourneyView](../../src/ui/JourneyViews.tsx) | [IT-JOURNEYVIEW](../../src/adapters/journey.test.ts)<br>[ST-JOURNEY-01](../../tests/e2e/journey.spec.ts) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-003"></a>**SPEC-JOURNEY-003** 点数 3 の作業を足し、名前の変更・並べ替え・削除ができる | [planJourneyEdit](../../src/domain/journey-edit.ts)<br>[StepView](../../src/ui/JourneyViews.tsx) | [IT-JOURNEYEDIT](../../src/adapters/journey.test.ts)<br>[ST-JOURNEY-02](../../tests/e2e/journey.spec.ts)<br>[ST-VSCODE-28](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-004"></a>**SPEC-JOURNEY-004** 選んだ作業の点数を 0 から 5 の整数に変えられる | [planJourneyEdit](../../src/domain/journey-edit.ts) | [IT-JOURNEYEDIT](../../src/adapters/journey.test.ts)<br>[ST-JOURNEY-01](../../tests/e2e/journey.spec.ts)<br>[ST-VSCODE-28](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-005"></a>**SPEC-JOURNEY-005** 関わる人をカンマ区切りで変え、空にすると人の欄を外せる | [planJourneyEdit](../../src/domain/journey-edit.ts)<br>[StepView](../../src/ui/JourneyViews.tsx) | [IT-JOURNEYEDIT](../../src/adapters/journey.test.ts)<br>[ST-JOURNEY-01](../../tests/e2e/journey.spec.ts) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-006"></a>**SPEC-JOURNEY-006** 操作した箇所以外の本文・コメント・改行を保つ。安全に変更できないときは本文を保って理由を示す | [isExpectedJourneyEdit](../../src/application/journey-edit-check.ts)<br>[planJourneyEdit](../../src/domain/journey-edit.ts) | [IT-JOURNEYEDIT](../../src/adapters/journey.test.ts)<br>[ST-JOURNEY-02](../../tests/e2e/journey.spec.ts)<br>[ST-JOURNEY-03](../../tests/e2e/journey.spec.ts)<br>[ST-VSCODE-28](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-007"></a>**SPEC-JOURNEY-007** 不正な点数、区切りが曖昧な欄や図に出ない読み上げ用の説明を知らせる | [parseJourneyDiagram](../../src/adapters/journey-parser.ts) | [IT-JOURNEYREAD](../../src/adapters/journey.test.ts)<br>[ST-JOURNEY-03](../../tests/e2e/journey.spec.ts) | ✅ |
| [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | <a id="spec-journey-008"></a>**SPEC-JOURNEY-008** SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts) | [IT-JOURNEYVIEW](../../src/adapters/journey.test.ts)<br>[ST-JOURNEY-04](../../tests/e2e/journey.spec.ts)<br>[ST-JOURNEY-05](../../tests/e2e/journey.spec.ts) | ✅ |

### NOTE — メモ

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-001"></a>**SPEC-NOTE-001** メモを、Mermaid と同じ置き場所と配色で出す。状態遷移図の長いメモは折り返す | [toNotes](../../src/adapters/class-parser.ts)<br>[mermaidLayout](../../src/adapters/mermaid-layout.ts)<br>[toNotes](../../src/adapters/state-parser.ts)<br>[layoutSequence](../../src/application/sequence-layout.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-NOTE](../../src/adapters/note.test.ts)<br>[IT-NOTEVIEW](../../src/adapters/note.test.ts)<br>[ST-NOTE-01](../../tests/e2e/note.spec.ts)<br>[ST-NOTE-02](../../tests/e2e/note.spec.ts)<br>[ST-NOTE-03](../../tests/e2e/note.spec.ts)<br>[UT-NOTEWRAP](../../src/adapters/note.test.ts) | ✅ |
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-002"></a>**SPEC-NOTE-002** 選んだ状態・クラス・参加者、選んだメッセージのすぐ下、クラス図の全体に、メモを足せる | [Diagram](../../src/ui/Diagram.tsx) | [IT-NOTEEDIT](../../src/adapters/note.test.ts)<br>[IT-NOTEPBT](../../src/adapters/note.test.ts)<br>[ST-NOTE-01](../../tests/e2e/note.spec.ts)<br>[ST-NOTE-02](../../tests/e2e/note.spec.ts)<br>[ST-NOTE-03](../../tests/e2e/note.spec.ts) | ✅ |
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-003"></a>**SPEC-NOTE-003** メモの文字を、図から変えられる。複数行で書いたメモは、その書き方のまま残す | [encodeStateNote](../../src/domain/label.ts)<br>[planNoteLabel](../../src/domain/note-edit.ts)<br>[Diagram](../../src/ui/Diagram.tsx) | [IT-NOTEEDIT](../../src/adapters/note.test.ts)<br>[IT-NOTEPBT](../../src/adapters/note.test.ts)<br>[ST-NOTE-01](../../tests/e2e/note.spec.ts) | ✅ |
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-004"></a>**SPEC-NOTE-004** メモだけを消せる。付いていた状態・クラス・参加者は残る | [Diagram](../../src/ui/Diagram.tsx) | [IT-NOTEEDIT](../../src/adapters/note.test.ts)<br>[IT-NOTEPBT](../../src/adapters/note.test.ts)<br>[ST-NOTE-01](../../tests/e2e/note.spec.ts) | ✅ |
| [REQ-NOTE-01](requirements-spec.ja.md#note) | <a id="spec-note-006"></a>**SPEC-NOTE-006** 書き出す画像にも、メモを出す | [toSvg](../../src/application/diagram-svg.ts) | [IT-NOTEVIEW](../../src/adapters/note.test.ts)<br>[ST-NOTE-03](../../tests/e2e/note.spec.ts) | ✅ |
| [REQ-NOTE-02](requirements-spec.ja.md#note) | <a id="spec-note-005"></a>**SPEC-NOTE-005** 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [isExpectedNotes](../../src/application/note-check.ts)<br>[planNoteLabel](../../src/domain/note-edit.ts) | [IT-NOTENO](../../src/adapters/note.test.ts)<br>[IT-NOTEPBT](../../src/adapters/note.test.ts)<br>[ST-NOTE-04](../../tests/e2e/note.spec.ts) | ✅ |

### REQUIREMENT — 要求図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-001"></a>**SPEC-REQUIREMENT-001** 6 種類の要求と要素を区別し、ID・本文・リスク・検証方法・要素の種類・参照先を表示する | [parseRequirementDiagram](../../src/adapters/requirement-parser.ts)<br>[requirementRows](../../src/application/requirement-box.ts)<br>[RequirementRows](../../src/ui/RequirementRows.tsx) | [IT-REQREAD](../../src/adapters/requirement.test.ts)<br>[ST-REQ-01](../../tests/e2e/requirement.spec.ts) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-002"></a>**SPEC-REQUIREMENT-002** 7 種類の関係を、名前と向きを付けて表示する。contains は始まりに丸と十字の付いた実線、ほかは点線の矢印にする | [parseRequirementDiagram](../../src/adapters/requirement-parser.ts)<br>[endMarks](../../src/application/route-path.ts) | [IT-REQREAD](../../src/adapters/requirement.test.ts)<br>[ST-REQ-01](../../tests/e2e/requirement.spec.ts) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-003"></a>**SPEC-REQUIREMENT-003** 要求と要素を足し、名前を変え、消せる。名前を変えると、関係や色の指定の名前も変える。使われている名前は断る | [planRequirementEdit](../../src/domain/requirement-edit.ts) | [IT-REQNAME](../../src/adapters/requirement.test.ts)<br>[ST-REQ-02](../../tests/e2e/requirement.spec.ts)<br>[ST-REQ-04](../../tests/e2e/requirement.spec.ts)<br>[ST-VSCODE-48](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-004"></a>**SPEC-REQUIREMENT-004** 要求の種類を変え、それぞれの項目を書き、消せる | [planRequirementEdit](../../src/domain/requirement-edit.ts)<br>[RequirementRows](../../src/ui/RequirementRows.tsx)<br>[RequirementTools](../../src/ui/RequirementTools.tsx) | [IT-REQFIELD](../../src/adapters/requirement.test.ts)<br>[ST-REQ-03](../../tests/e2e/requirement.spec.ts)<br>[ST-VSCODE-48](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-005"></a>**SPEC-REQUIREMENT-005** 要求や要素をつなぎ、関係の種類を変え、向きを逆にし、消せる | [planRequirementEdit](../../src/domain/requirement-edit.ts)<br>[RequirementTools](../../src/ui/RequirementTools.tsx) | [IT-REQLINE](../../src/adapters/requirement.test.ts)<br>[IT-REQRENDER](../../src/adapters/requirement.test.ts)<br>[ST-REQ-02](../../tests/e2e/requirement.spec.ts)<br>[ST-VSCODE-48](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-006"></a>**SPEC-REQUIREMENT-006** ほかの本文・コメント・改行を保つ。色の指定や、図に出ていない関係、別の定義が残るものを消すときは、対象と行を示して断る | [isExpectedRequirementEdit](../../src/application/requirement-edit-check.ts)<br>[planRequirementEdit](../../src/domain/requirement-edit.ts) | [IT-REQALL](../../src/adapters/requirement.test.ts)<br>[IT-REQFIELD](../../src/adapters/requirement.test.ts)<br>[IT-REQLINE](../../src/adapters/requirement.test.ts)<br>[IT-REQNAME](../../src/adapters/requirement.test.ts)<br>[ST-REQ-02](../../tests/e2e/requirement.spec.ts)<br>[ST-REQ-03](../../tests/e2e/requirement.spec.ts)<br>[ST-REQ-04](../../tests/e2e/requirement.spec.ts)<br>[ST-VSCODE-48](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-007"></a>**SPEC-REQUIREMENT-007** 色、Markdown の飾り、読み上げ用の説明など、図に出ない指定を知らせ、本文に残す | [parseRequirementDiagram](../../src/adapters/requirement-parser.ts) | [IT-REQREAD](../../src/adapters/requirement.test.ts)<br>[ST-REQ-04](../../tests/e2e/requirement.spec.ts) | ✅ |
| [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | <a id="spec-requirement-008"></a>**SPEC-REQUIREMENT-008** SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [IT-REQRENDER](../../src/adapters/requirement.test.ts)<br>[ST-REQ-05](../../tests/e2e/requirement.spec.ts) | ✅ |

### SWIMLANE — スイムレーン図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-001"></a>**SPEC-SWIMLANE-001** swimlane と swimlane-beta のいちばん外側の subgraph を、空のものも含めて、書いた順に帯状のレーンで並べる。中の subgraph は普通の枠にし、レーンの外のノードは題のないレーンにまとめる | [toLane](../../src/adapters/mermaid-layout.ts)<br>[](../../src/application/frame-shape.ts) | [IT-SWIMLAYOUT](../../src/adapters/swimlane.test.ts)<br>[IT-SWIMREAD](../../src/adapters/swimlane.test.ts)<br>[ST-SWIMLANE-01](../../tests/e2e/swimlane.spec.ts) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-002"></a>**SPEC-SWIMLANE-002** LR・RL ではレーンを横に、TB・TD・BT では縦に伸ばす。どの向きでも、レーンをまたぐ矢印とその文字を編集できる | [toLane](../../src/adapters/mermaid-layout.ts) | [IT-SWIMLAYOUT](../../src/adapters/swimlane.test.ts)<br>[ST-SWIMLANE-01](../../tests/e2e/swimlane.spec.ts) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-003"></a>**SPEC-SWIMLANE-003** レーンを足し、題を変え、中にノードを足せる。レーンを外しても、中のノードと矢印は残す | [SwimlaneTools](../../src/ui/SwimlaneTools.tsx) | [IT-SWIMLANE](../../src/adapters/swimlane.test.ts)<br>[ST-SWIMLANE-02](../../tests/e2e/swimlane.spec.ts)<br>[ST-SWIMLANE-04](../../tests/e2e/swimlane.spec.ts) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-004"></a>**SPEC-SWIMLANE-004** レーンを 1 つ前か後ろへ動かせる。ノードの入るレーンや linkStyle の番号が指す矢印が変わるときは、理由を示して断る | [planSwimlaneEdit](../../src/domain/swimlane-edit.ts)<br>[FrameChoice](../../src/ui/FrameChoice.tsx)<br>[SwimlaneTools](../../src/ui/SwimlaneTools.tsx) | [IT-SWIMALL](../../src/adapters/swimlane.test.ts)<br>[ST-SWIMLANE-02](../../tests/e2e/swimlane.spec.ts)<br>[ST-SWIMLANE-06](../../tests/e2e/swimlane.spec.ts)<br>[ST-VSCODE-41](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-005"></a>**SPEC-SWIMLANE-005** ノードをドラッグか選択欄で別のレーンへ移し、レーンの外にも出せる。矢印・文字・ほかのノードのレーンは変えない | [planSwimlaneEdit](../../src/domain/swimlane-edit.ts)<br>[laneAt](../../src/ui/Diagram.tsx)<br>[SwimlaneTools](../../src/ui/SwimlaneTools.tsx) | [IT-SWIMALL](../../src/adapters/swimlane.test.ts)<br>[IT-SWIMPLACE](../../src/adapters/swimlane.test.ts)<br>[ST-SWIMLANE-03](../../tests/e2e/swimlane.spec.ts)<br>[ST-VSCODE-41](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-006"></a>**SPEC-SWIMLANE-006** 2 つのレーンに書かれたノードは、Mermaid と同じく先のレーンに入れ、そのことを知らせる。位置の指定と subgraph の中の direction は使われないことも知らせる | [hiddenInLanes](../../src/adapters/mermaid-parser.ts) | [IT-SWIMREAD](../../src/adapters/swimlane.test.ts)<br>[ST-SWIMLANE-04](../../tests/e2e/swimlane.spec.ts) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-007"></a>**SPEC-SWIMLANE-007** ほかの本文・コメント・改行を保つ。結果を確かめられない書き換えは、理由を示して断る | [isExpectedSwimlaneEdit](../../src/application/swimlane-edit-check.ts) | [IT-SWIMALL](../../src/adapters/swimlane.test.ts)<br>[IT-SWIMLANE](../../src/adapters/swimlane.test.ts)<br>[IT-SWIMPLACE](../../src/adapters/swimlane.test.ts)<br>[ST-VSCODE-41](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | <a id="spec-swimlane-008"></a>**SPEC-SWIMLANE-008** SVG・PNG に書き出し、元の本文を Mermaid のレーンで確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [IT-SWIMRENDER](../../src/adapters/swimlane.test.ts)<br>[ST-SWIMLANE-05](../../tests/e2e/swimlane.spec.ts) | ✅ |

### TIMELINE — タイムライン

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-001"></a>**SPEC-TIMELINE-001** 題・区分・時期・出来事を記述順に表示する。続きの行の出来事も直前の時期に含める | [parseTimelineDiagram](../../src/adapters/timeline-parser.ts)<br>[layoutTimeline](../../src/application/timeline-layout.ts)<br>[TimelineView](../../src/ui/TimelineViews.tsx) | [IT-TIMEREAD](../../src/adapters/timeline.test.ts)<br>[ST-TIMELINE-01](../../tests/e2e/timeline.spec.ts)<br>[ST-VSCODE-32](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-002"></a>**SPEC-TIMELINE-002** 同名の区分も別々に表示する。時期は標準では左から右へ、TD では上から下へ並べる。出来事は時間軸と直角に並べる | [layoutTimeline](../../src/application/timeline-layout.ts)<br>[drawTimeline](../../src/application/timeline-layout.ts)<br>[TimelineView](../../src/ui/TimelineViews.tsx) | [IT-TIMEREAD](../../src/adapters/timeline.test.ts)<br>[ST-TIMELINE-01](../../tests/e2e/timeline.spec.ts) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-003"></a>**SPEC-TIMELINE-003** 末尾か選んだ時期の次に時期を足し、文字を変え、出来事ごと削除できる | [planTimelineEdit](../../src/domain/timeline-edit.ts)<br>[TimelineItemView](../../src/ui/TimelineViews.tsx)<br>[TimelineTools](../../src/ui/TimelineViews.tsx) | [IT-TIMEEDIT](../../src/adapters/timeline.test.ts)<br>[ST-TIMELINE-02](../../tests/e2e/timeline.spec.ts) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-004"></a>**SPEC-TIMELINE-004** 時期の末尾か選んだ出来事の次に出来事を足し、文字を変え、選んだ出来事を削除できる | [planTimelineEdit](../../src/domain/timeline-edit.ts)<br>[TimelineItemView](../../src/ui/TimelineViews.tsx)<br>[TimelineTools](../../src/ui/TimelineViews.tsx) | [IT-TIMEEDIT](../../src/adapters/timeline.test.ts)<br>[ST-TIMELINE-02](../../tests/e2e/timeline.spec.ts)<br>[ST-VSCODE-32](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-005"></a>**SPEC-TIMELINE-005** 区分をまたぐ場合も隣の時期と出来事ごと入れ替える。出来事は同じ時期の中で並べ替える | [planTimelineEdit](../../src/domain/timeline-edit.ts)<br>[TimelineTools](../../src/ui/TimelineViews.tsx) | [IT-TIMEEDIT](../../src/adapters/timeline.test.ts)<br>[ST-TIMELINE-01](../../tests/e2e/timeline.spec.ts)<br>[ST-TIMELINE-02](../../tests/e2e/timeline.spec.ts) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-006"></a>**SPEC-TIMELINE-006** 操作した箇所以外の文字・空白・コメント・改行を保つ。変更後の本文を読み直し、安全に変更できなければ理由を示して断る | [isExpectedTimelineEdit](../../src/application/timeline-edit-check.ts)<br>[planTimelineEdit](../../src/domain/timeline-edit.ts) | [IT-TIMEEDIT](../../src/adapters/timeline.test.ts)<br>[IT-TIMESAFE](../../src/adapters/timeline.test.ts)<br>[ST-TIMELINE-02](../../tests/e2e/timeline.spec.ts)<br>[ST-TIMELINE-03](../../tests/e2e/timeline.spec.ts)<br>[ST-VSCODE-32](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-007"></a>**SPEC-TIMELINE-007** 表示しない読み上げ用の説明・描画設定・重複する題・HTML 書式や曖昧なラベルを知らせる | [parseTimelineDiagram](../../src/adapters/timeline-parser.ts) | [IT-TIMESAFE](../../src/adapters/timeline.test.ts)<br>[ST-TIMELINE-03](../../tests/e2e/timeline.spec.ts) | ✅ |
| [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | <a id="spec-timeline-008"></a>**SPEC-TIMELINE-008** 画面の配置で SVG・PNG に書き出し、本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts)<br>[toSvg](../../src/application/diagram-svg.ts)<br>[drawTimeline](../../src/application/timeline-layout.ts) | [IT-TIMEREAD](../../src/adapters/timeline.test.ts)<br>[ST-TIMELINE-04](../../tests/e2e/timeline.spec.ts) | ✅ |

### USECASE — ユースケース図

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-001"></a>**SPEC-USECASE-001** アクター、楕円と四角のユースケース、システムの境界を区別して表示する。宣言のない線の端は、楕円のユースケースにする | [parseUsecaseDiagram](../../src/adapters/usecase-parser.ts) | [IT-USECASEREAD](../../src/adapters/usecase.test.ts)<br>[ST-USECASE-01](../../tests/e2e/usecase.spec.ts)<br>[ST-VSCODE-39](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-002"></a>**SPEC-USECASE-002** 関連・包含（include）・拡張（extend）・汎化を、線と先の形と文字で区別して表示する | [parseUsecaseDiagram](../../src/adapters/usecase-parser.ts)<br>[endMarks](../../src/application/route-path.ts) | [IT-USECASEREAD](../../src/adapters/usecase.test.ts)<br>[ST-USECASE-01](../../tests/e2e/usecase.spec.ts) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-003"></a>**SPEC-USECASE-003** アクターとユースケースを境界の内外に足し、ID を変えずに名前を変え、つながる線と一緒に消せる | [planUsecaseEdit](../../src/domain/usecase-edit.ts) | [IT-USECASEEDIT](../../src/adapters/usecase.test.ts)<br>[ST-USECASE-02](../../tests/e2e/usecase.spec.ts)<br>[ST-VSCODE-39](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-004"></a>**SPEC-USECASE-004** 要素をつなぎ、線の種類と文字を変え、消せる。両端の組み合わせで使えない種類は、理由を示して断る | [planUsecaseEdit](../../src/domain/usecase-edit.ts)<br>[UsecaseTools](../../src/ui/UsecaseTools.tsx) | [IT-USECASELINE](../../src/adapters/usecase.test.ts)<br>[ST-USECASE-02](../../tests/e2e/usecase.spec.ts)<br>[ST-VSCODE-39](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-005"></a>**SPEC-USECASE-005** 境界を足し、題を変え、要素を出し入れし、枠だけを外せる。境界は 1 段だけにし、中に線を書かない | [planUsecaseEdit](../../src/domain/usecase-edit.ts)<br>[FrameChoice](../../src/ui/FrameChoice.tsx)<br>[UsecaseTools](../../src/ui/UsecaseTools.tsx) | [IT-USECASEBOUNDARY](../../src/adapters/usecase.test.ts)<br>[ST-USECASE-03](../../tests/e2e/usecase.spec.ts)<br>[ST-VSCODE-39](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-006"></a>**SPEC-USECASE-006** ほかの本文・コメント・改行を保つ。メモや色などが指しているものを消すときは、対象と行を示して断る | [isExpectedUsecaseEdit](../../src/application/usecase-edit-check.ts)<br>[planUsecaseEdit](../../src/domain/usecase-edit.ts) | [IT-USECASEALL](../../src/adapters/usecase.test.ts)<br>[IT-USECASEBOUNDARY](../../src/adapters/usecase.test.ts)<br>[IT-USECASEEDIT](../../src/adapters/usecase.test.ts)<br>[IT-USECASELINE](../../src/adapters/usecase.test.ts)<br>[ST-USECASE-04](../../tests/e2e/usecase.spec.ts)<br>[ST-VSCODE-39](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-007"></a>**SPEC-USECASE-007** アクターの種類、<<...>>、メモ、JSON ノード、色など、図に出ない指定を知らせ、本文に残す | [parseUsecaseDiagram](../../src/adapters/usecase-parser.ts) | [IT-USECASEREAD](../../src/adapters/usecase.test.ts)<br>[ST-USECASE-04](../../tests/e2e/usecase.spec.ts) | ✅ |
| [REQ-USECASE-01](requirements-spec.ja.md#usecase) | <a id="spec-usecase-008"></a>**SPEC-USECASE-008** SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [mermaidRenderer](../../src/adapters/mermaid-renderer.ts) | [IT-USECASERENDER](../../src/adapters/usecase.test.ts)<br>[ST-USECASE-05](../../tests/e2e/usecase.spec.ts) | ✅ |

### ARCH — 構造と開発

| 要求 | 仕様 | 実装 | テスト | 状態 |
|---|---|---|---|---|
| [REQ-ARCH-01](requirements-spec.ja.md#arch) | <a id="spec-arch-001"></a>**SPEC-ARCH-001** 層の依存は、設計書 6.2 の向きだけにする | — | [SA-LAYER](../../tests/static/layers.test.ts) | ✅ |
| [REQ-ARCH-02](requirements-spec.ja.md#arch) | <a id="spec-arch-002"></a>**SPEC-ARCH-002** つながりの抜けと食い違いを見つけたら、失敗させる | [findProblems](../../spec/tools/trace.ts) | [UT-DOC](../../tests/trace/documents.test.ts)<br>[UT-TRACE](../../tests/trace/trace.test.ts) | ✅ |
| [REQ-ARCH-02](requirements-spec.ja.md#arch) | <a id="spec-arch-003"></a>**SPEC-ARCH-003** 要求仕様書・設計書・テスト仕様書・マトリクス・カバレッジを、1 つのサイトからたどれる | [renderPage](../../spec/tools/pages.ts) | [UT-PAGE](../../tests/trace/pages.test.ts) | ✅ |
| [REQ-ARCH-03](requirements-spec.ja.md#arch) | <a id="spec-arch-004"></a>**SPEC-ARCH-004** 拡張機能は MIT ライセンスで公開し、配るファイルに、その文と、同梱したライブラリのライセンスの文を入れる | — | [SA-PACKAGE](../../tests/static/package.test.ts)<br>[ST-VSCODE-18](../../tests/vscode/extension.spec.ts) | ✅ |
| [REQ-ARCH-03](requirements-spec.ja.md#arch) | <a id="spec-arch-005"></a>**SPEC-ARCH-005** 説明に、アイコン・画面の画像・探すための語と、今の版の変更履歴をそろえる | — | [SA-PACKAGE](../../tests/static/package.test.ts) | ✅ |
| [REQ-ARCH-04](requirements-spec.ja.md#arch) | <a id="spec-arch-006"></a>**SPEC-ARCH-006** 版のタグを push すると、検査した配布ファイルを Marketplace と GitHub Releases に出す。アクセス用の鍵は預けず、公開できる権限は公開する処理だけに渡す | — | [SA-RELEASE](../../tests/static/release.test.ts) | ✅ |
| [REQ-ARCH-04](requirements-spec.ja.md#arch) | <a id="spec-arch-007"></a>**SPEC-ARCH-007** タグと版の番号が違う、変更履歴にその版がない、main にないコミットのどれかなら、公開せずに止まる | [releaseNotes](../../spec/tools/release.ts) | [SA-NOTES](../../tests/static/release.test.ts)<br>[SA-RELEASE](../../tests/static/release.test.ts) | ✅ |

## 3. 仕様 × モジュール（XDDP 形式）

●は実装、○はテスト。数字は、印の付いた宣言とテストの ID の数。仕様を変えるときは行を横に見て影響するモジュールを、モジュールを変えるときは列を縦に見て確かめ直す仕様を探す。

| 仕様 | domain | application | adapters | ui | vscode | spec | UT | IT | ST | SA |
|---|---|---|---|---|---|---|---|---|---|---|
| [SPEC-VIEW-001](#spec-view-001) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-VIEW-002](#spec-view-002) |  |  | ●1 |  |  |  |  | ○1 |  |  |
| [SPEC-VIEW-003](#spec-view-003) |  |  | ●1 |  |  |  |  | ○1 |  |  |
| [SPEC-VIEW-004](#spec-view-004) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-VIEW-005](#spec-view-005) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-VIEW-006](#spec-view-006) |  |  | ●2 |  |  |  |  | ○3 | ○1 |  |
| [SPEC-VIEW-007](#spec-view-007) |  | ●1 | ●1 |  |  |  |  | ○1 |  |  |
| [SPEC-VIEW-015](#spec-view-015) |  | ●1 |  | ●1 |  |  |  |  | ○2 |  |
| [SPEC-VIEW-016](#spec-view-016) |  | ●1 | ●1 | ●1 |  |  |  | ○3 | ○1 |  |
| [SPEC-VIEW-017](#spec-view-017) |  | ●1 |  | ●1 |  |  | ○1 |  | ○1 |  |
| [SPEC-VIEW-008](#spec-view-008) |  | ●2 |  | ●1 |  |  | ○2 |  |  |  |
| [SPEC-VIEW-009](#spec-view-009) |  |  |  | ●1 |  |  |  |  | ○2 |  |
| [SPEC-VIEW-010](#spec-view-010) |  |  |  |  |  |  |  |  | ○1 |  |
| [SPEC-VIEW-011](#spec-view-011) |  | ●1 |  | ●1 |  |  | ○1 |  | ○2 |  |
| [SPEC-VIEW-012](#spec-view-012) |  |  | ●1 | ●2 |  |  |  | ○1 | ○1 |  |
| [SPEC-VIEW-013](#spec-view-013) |  | ●1 |  |  |  |  | ○1 |  | ○1 |  |
| [SPEC-VIEW-014](#spec-view-014) |  |  |  |  |  |  |  |  | ○2 |  |
| [SPEC-VIEW-018](#spec-view-018) |  | ●1 |  | ●1 |  |  | ○1 |  | ○3 |  |
| [SPEC-VIEW-019](#spec-view-019) |  |  |  | ●2 |  |  |  |  | ○4 |  |
| [SPEC-VIEW-020](#spec-view-020) |  |  |  | ●2 |  |  |  |  | ○3 |  |
| [SPEC-VIEW-021](#spec-view-021) |  | ●1 |  | ●2 |  |  | ○1 |  | ○3 |  |
| [SPEC-VIEW-022](#spec-view-022) |  | ●1 |  |  | ●1 |  | ○1 |  | ○4 |  |
| [SPEC-VIEW-023](#spec-view-023) |  | ●1 |  | ●2 |  |  |  |  | ○3 |  |
| [SPEC-VIEW-024](#spec-view-024) |  | ●1 |  | ●2 |  |  | ○1 |  | ○4 |  |
| [SPEC-VIEW-025](#spec-view-025) |  |  |  | ●2 |  |  |  |  | ○4 |  |
| [SPEC-VIEW-026](#spec-view-026) |  | ●1 | ●1 |  |  |  |  | ○4 | ○4 |  |
| [SPEC-VIEW-027](#spec-view-027) |  | ●1 | ●1 |  |  |  |  | ○1 | ○2 |  |
| [SPEC-VIEW-028](#spec-view-028) |  | ●2 |  | ●2 |  |  | ○1 |  | ○3 |  |
| [SPEC-VIEW-029](#spec-view-029) |  | ●1 |  | ●1 |  |  | ○1 |  | ○2 |  |
| [SPEC-VIEW-030](#spec-view-030) |  |  |  | ●1 |  |  |  |  | ○3 |  |
| [SPEC-VIEW-031](#spec-view-031) |  |  |  | ●1 |  |  |  |  | ○5 |  |
| [SPEC-VIEW-032](#spec-view-032) |  | ●1 |  | ●2 |  |  |  | ○1 | ○6 |  |
| [SPEC-VIEW-033](#spec-view-033) |  | ●1 |  | ●3 |  |  | ○1 |  | ○5 |  |
| [SPEC-VIEW-034](#spec-view-034) |  |  |  | ●1 |  |  |  |  | ○3 |  |
| [SPEC-VIEW-035](#spec-view-035) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-EDIT-001](#spec-edit-001) | ●2 |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-EDIT-002](#spec-edit-002) |  |  |  | ●1 |  |  |  |  | ○4 |  |
| [SPEC-EDIT-003](#spec-edit-003) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-EDIT-004](#spec-edit-004) | ●1 |  |  | ●1 |  |  |  | ○1 | ○4 |  |
| [SPEC-EDIT-005](#spec-edit-005) | ●1 |  |  | ●1 |  |  |  | ○2 | ○1 |  |
| [SPEC-EDIT-006](#spec-edit-006) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-EDIT-007](#spec-edit-007) | ●1 |  |  | ●1 |  |  |  | ○2 | ○2 |  |
| [SPEC-EDIT-008](#spec-edit-008) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-EDIT-009](#spec-edit-009) |  |  |  | ●1 |  |  |  |  | ○5 |  |
| [SPEC-EDIT-010](#spec-edit-010) | ●1 |  |  |  |  |  |  | ○1 | ○3 |  |
| [SPEC-EDIT-011](#spec-edit-011) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-EDIT-014](#spec-edit-014) | ●1 |  |  | ●1 |  |  |  | ○1 | ○3 |  |
| [SPEC-EDIT-015](#spec-edit-015) | ●1 | ●1 |  |  |  |  |  | ○3 | ○2 |  |
| [SPEC-EDIT-016](#spec-edit-016) | ●1 |  |  | ●1 |  |  |  | ○2 | ○1 |  |
| [SPEC-EDIT-017](#spec-edit-017) |  | ●1 | ●1 |  |  |  |  |  | ○1 |  |
| [SPEC-EDIT-018](#spec-edit-018) | ●1 | ●1 |  | ●1 |  |  |  | ○1 | ○3 |  |
| [SPEC-EDIT-019](#spec-edit-019) | ●1 | ●1 |  |  |  |  |  | ○1 | ○3 |  |
| [SPEC-EDIT-020](#spec-edit-020) | ●1 | ●1 |  |  |  |  |  | ○1 | ○5 |  |
| [SPEC-EDIT-021](#spec-edit-021) | ●1 |  | ●1 |  |  |  |  | ○1 | ○3 |  |
| [SPEC-EDIT-022](#spec-edit-022) | ●2 |  |  |  |  |  |  | ○1 | ○5 |  |
| [SPEC-EDIT-023](#spec-edit-023) | ●1 | ●1 |  |  |  |  |  | ○1 | ○3 |  |
| [SPEC-EDIT-024](#spec-edit-024) |  |  |  | ●1 |  |  |  |  | ○2 |  |
| [SPEC-EDIT-012](#spec-edit-012) |  |  |  | ●1 |  |  |  |  | ○3 |  |
| [SPEC-EDIT-013](#spec-edit-013) | ●1 | ●1 |  | ●1 |  |  |  | ○2 | ○3 |  |
| [SPEC-MOVE-001](#spec-move-001) | ●1 |  |  | ●1 |  |  |  | ○1 | ○3 |  |
| [SPEC-MOVE-002](#spec-move-002) |  | ●1 | ●1 |  |  |  | ○1 | ○1 | ○1 |  |
| [SPEC-MOVE-003](#spec-move-003) |  | ●1 |  | ●1 |  |  | ○1 |  | ○1 |  |
| [SPEC-MOVE-004](#spec-move-004) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-MOVE-005](#spec-move-005) | ●1 |  |  | ●1 |  |  |  | ○2 | ○1 |  |
| [SPEC-MOVE-006](#spec-move-006) | ●1 |  |  |  |  |  |  | ○1 | ○2 |  |
| [SPEC-HIST-001](#spec-hist-001) |  |  |  | ●2 |  |  |  |  | ○9 |  |
| [SPEC-HIST-002](#spec-hist-002) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-FILE-001](#spec-file-001) |  |  | ●1 | ●1 |  |  |  |  | ○2 |  |
| [SPEC-FILE-002](#spec-file-002) |  | ●2 |  |  |  |  | ○1 |  | ○1 |  |
| [SPEC-FILE-003](#spec-file-003) |  |  | ●1 |  |  |  |  |  | ○1 |  |
| [SPEC-FILE-004](#spec-file-004) |  |  |  | ●1 |  |  |  |  | ○2 |  |
| [SPEC-FILE-005](#spec-file-005) |  |  | ●1 | ●1 |  |  |  |  | ○1 |  |
| [SPEC-FILE-006](#spec-file-006) |  |  | ●1 |  |  |  |  |  | ○1 |  |
| [SPEC-FILE-007](#spec-file-007) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-FILE-008](#spec-file-008) |  |  | ●1 | ●1 |  |  |  |  | ○2 |  |
| [SPEC-EXPORT-001](#spec-export-001) |  | ●2 |  | ●2 |  |  | ○2 |  | ○6 |  |
| [SPEC-EXPORT-002](#spec-export-002) |  |  |  | ●3 |  |  |  |  | ○1 |  |
| [SPEC-EXPORT-003](#spec-export-003) |  |  |  | ●1 |  |  |  |  | ○2 |  |
| [SPEC-EXPORT-009](#spec-export-009) |  |  |  | ●3 |  |  |  |  | ○3 |  |
| [SPEC-EXPORT-010](#spec-export-010) |  |  |  | ●1 |  |  |  |  | ○2 |  |
| [SPEC-EXPORT-004](#spec-export-004) |  |  | ●1 | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-EXPORT-005](#spec-export-005) |  | ●1 |  | ●3 |  |  | ○1 |  | ○1 |  |
| [SPEC-EXPORT-006](#spec-export-006) |  |  | ●1 | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-EXPORT-007](#spec-export-007) |  |  |  | ●1 |  |  |  |  | ○2 |  |
| [SPEC-EXPORT-008](#spec-export-008) |  |  |  | ●1 |  |  |  |  | ○2 |  |
| [SPEC-VSC-001](#spec-vsc-001) |  |  |  |  | ●2 |  |  |  | ○1 |  |
| [SPEC-VSC-013](#spec-vsc-013) |  |  |  |  | ●1 |  |  |  | ○2 |  |
| [SPEC-VSC-002](#spec-vsc-002) |  |  |  |  | ●2 |  |  |  | ○3 |  |
| [SPEC-VSC-003](#spec-vsc-003) |  |  |  |  | ●1 |  |  |  | ○3 |  |
| [SPEC-VSC-004](#spec-vsc-004) |  | ●1 |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-VSC-005](#spec-vsc-005) |  | ●2 |  | ●1 |  |  |  |  | ○22 |  |
| [SPEC-VSC-006](#spec-vsc-006) |  | ●1 |  | ●1 | ●1 |  |  |  | ○2 |  |
| [SPEC-VSC-007](#spec-vsc-007) |  | ●1 |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-VSC-008](#spec-vsc-008) |  | ●2 |  |  |  |  | ○1 |  |  |  |
| [SPEC-VSC-009](#spec-vsc-009) |  | ●1 |  | ●1 | ●1 |  | ○1 |  | ○2 |  |
| [SPEC-VSC-010](#spec-vsc-010) |  | ●1 |  | ●1 | ●1 |  | ○1 |  | ○1 |  |
| [SPEC-VSC-011](#spec-vsc-011) |  | ●1 |  |  | ●1 |  | ○1 |  | ○2 |  |
| [SPEC-VSC-012](#spec-vsc-012) |  | ●1 |  |  |  |  | ○1 |  |  |  |
| [SPEC-VSC-014](#spec-vsc-014) |  | ●2 |  |  | ●1 |  | ○1 |  | ○1 |  |
| [SPEC-VSC-015](#spec-vsc-015) |  | ●2 |  |  |  |  | ○2 |  | ○1 |  |
| [SPEC-VSC-016](#spec-vsc-016) |  | ●2 |  |  |  |  | ○2 |  | ○2 |  |
| [SPEC-VSC-017](#spec-vsc-017) |  | ●2 |  |  |  |  | ○1 |  | ○2 |  |
| [SPEC-VSC-018](#spec-vsc-018) |  | ●2 |  |  | ●1 |  |  |  | ○2 |  |
| [SPEC-VSC-019](#spec-vsc-019) |  | ●3 |  |  | ●1 |  |  |  | ○3 |  |
| [SPEC-STATE-001](#spec-state-001) |  |  | ●1 |  |  |  |  | ○1 | ○2 |  |
| [SPEC-STATE-002](#spec-state-002) |  |  | ●1 | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-STATE-003](#spec-state-003) | ●2 |  |  | ●1 |  |  |  | ○1 | ○3 |  |
| [SPEC-STATE-004](#spec-state-004) | ●1 |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-STATE-005](#spec-state-005) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-STATE-008](#spec-state-008) |  |  | ●1 |  |  |  |  |  | ○1 |  |
| [SPEC-STATE-006](#spec-state-006) | ●1 | ●1 |  | ●1 |  |  |  | ○3 | ○1 |  |
| [SPEC-STATE-007](#spec-state-007) |  | ●1 |  |  |  |  |  |  | ○1 |  |
| [SPEC-SEQ-001](#spec-seq-001) |  |  | ●1 |  |  |  |  | ○1 | ○2 |  |
| [SPEC-SEQ-002](#spec-seq-002) |  | ●2 |  | ●1 |  |  | ○1 | ○1 | ○2 |  |
| [SPEC-SEQ-003](#spec-seq-003) | ●2 |  |  | ●1 |  |  |  | ○1 | ○3 |  |
| [SPEC-SEQ-004](#spec-seq-004) | ●1 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-SEQ-005](#spec-seq-005) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-SEQ-008](#spec-seq-008) |  |  | ●1 |  |  |  |  |  | ○1 |  |
| [SPEC-SEQ-009](#spec-seq-009) |  | ●2 | ●1 |  |  |  | ○1 | ○1 | ○1 |  |
| [SPEC-SEQ-010](#spec-seq-010) | ●1 | ●1 |  | ●1 |  |  | ○1 | ○1 | ○1 |  |
| [SPEC-SEQ-011](#spec-seq-011) | ●1 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-SEQ-012](#spec-seq-012) |  | ●2 |  | ●1 |  |  | ○1 | ○1 | ○1 |  |
| [SPEC-SEQ-013](#spec-seq-013) | ●1 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-SEQ-014](#spec-seq-014) |  | ●3 |  | ●2 |  |  | ○1 |  | ○3 |  |
| [SPEC-SEQ-015](#spec-seq-015) |  | ●1 |  |  |  |  |  |  | ○2 |  |
| [SPEC-SEQ-016](#spec-seq-016) | ●1 |  |  | ●1 |  |  |  |  | ○3 |  |
| [SPEC-SEQ-017](#spec-seq-017) |  | ●1 |  | ●1 |  |  | ○1 | ○1 | ○2 |  |
| [SPEC-SEQ-018](#spec-seq-018) | ●1 |  |  |  |  |  |  | ○1 | ○2 |  |
| [SPEC-SEQ-019](#spec-seq-019) | ●1 |  |  |  |  |  |  | ○1 | ○2 |  |
| [SPEC-SEQ-020](#spec-seq-020) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-SEQ-021](#spec-seq-021) |  |  |  | ●2 |  |  |  |  | ○4 |  |
| [SPEC-SEQ-022](#spec-seq-022) | ●1 | ●1 |  |  |  |  | ○1 | ○1 | ○2 |  |
| [SPEC-SEQ-023](#spec-seq-023) | ●2 |  |  | ●2 |  |  |  | ○1 | ○5 |  |
| [SPEC-SEQ-006](#spec-seq-006) | ●2 | ●1 |  | ●1 |  |  |  | ○8 | ○1 |  |
| [SPEC-SEQ-007](#spec-seq-007) |  | ●1 |  |  |  |  |  |  | ○1 |  |
| [SPEC-CLASS-001](#spec-class-001) |  | ●2 | ●1 | ●1 |  |  | ○1 | ○1 | ○1 |  |
| [SPEC-CLASS-002](#spec-class-002) |  | ●1 | ●2 | ●1 |  |  | ○1 | ○2 | ○1 |  |
| [SPEC-CLASS-003](#spec-class-003) | ●1 |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-CLASS-004](#spec-class-004) | ●3 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-CLASS-005](#spec-class-005) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-CLASS-008](#spec-class-008) |  | ●1 | ●1 |  |  |  | ○1 |  | ○2 |  |
| [SPEC-CLASS-009](#spec-class-009) | ●1 | ●1 | ●1 | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-CLASS-010](#spec-class-010) | ●4 | ●1 |  | ●1 |  |  | ○1 |  | ○1 |  |
| [SPEC-CLASS-011](#spec-class-011) |  | ●1 | ●1 | ●1 |  |  |  | ○1 | ○3 |  |
| [SPEC-CLASS-012](#spec-class-012) | ●1 |  |  | ●1 |  |  |  | ○1 | ○4 |  |
| [SPEC-CLASS-013](#spec-class-013) | ●1 |  |  |  |  |  |  | ○1 | ○2 |  |
| [SPEC-CLASS-014](#spec-class-014) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-CLASS-006](#spec-class-006) | ●1 | ●1 |  | ●1 |  |  |  | ○2 | ○1 |  |
| [SPEC-CLASS-007](#spec-class-007) |  | ●1 |  |  |  |  |  | ○1 |  |  |
| [SPEC-ER-001](#spec-er-001) |  | ●1 | ●1 |  |  |  | ○2 | ○1 | ○1 |  |
| [SPEC-ER-002](#spec-er-002) |  | ●1 | ●1 |  |  |  | ○1 | ○1 | ○1 |  |
| [SPEC-ER-003](#spec-er-003) | ●1 |  |  |  |  |  |  | ○1 | ○2 |  |
| [SPEC-ER-004](#spec-er-004) | ●2 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-ER-005](#spec-er-005) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-ER-009](#spec-er-009) | ●2 |  |  | ●1 |  |  |  | ○1 | ○3 |  |
| [SPEC-ER-010](#spec-er-010) | ●2 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-ER-008](#spec-er-008) |  | ●1 | ●1 |  |  |  | ○1 |  | ○1 |  |
| [SPEC-ER-006](#spec-er-006) | ●2 | ●1 |  |  |  |  |  | ○3 | ○3 |  |
| [SPEC-ER-007](#spec-er-007) |  | ●1 |  |  |  |  |  | ○1 |  |  |
| [SPEC-MIND-001](#spec-mind-001) |  |  | ●2 | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-MIND-002](#spec-mind-002) | ●2 |  |  | ●2 |  |  |  | ○1 | ○2 |  |
| [SPEC-MIND-003](#spec-mind-003) | ●2 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-MIND-004](#spec-mind-004) | ●1 |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-MIND-009](#spec-mind-009) |  |  |  | ●2 |  |  |  |  | ○2 |  |
| [SPEC-MIND-010](#spec-mind-010) |  |  |  | ●3 |  |  |  |  | ○2 |  |
| [SPEC-MIND-011](#spec-mind-011) | ●1 |  |  | ●1 |  |  |  | ○1 | ○3 |  |
| [SPEC-MIND-005](#spec-mind-005) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-MIND-008](#spec-mind-008) |  | ●1 | ●1 |  |  |  |  |  | ○1 |  |
| [SPEC-MIND-006](#spec-mind-006) | ●1 | ●1 |  |  |  |  |  | ○6 | ○2 |  |
| [SPEC-MIND-007](#spec-mind-007) |  | ●1 |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-MIND-012](#spec-mind-012) | ●1 |  |  | ●2 |  |  |  | ○3 | ○2 |  |
| [SPEC-MIND-013](#spec-mind-013) | ●2 |  |  |  |  |  |  | ○1 | ○3 |  |
| [SPEC-MIND-014](#spec-mind-014) | ●1 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-MIND-015](#spec-mind-015) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-BLOCK-001](#spec-block-001) |  | ●1 | ●1 |  |  |  |  | ○1 | ○2 |  |
| [SPEC-BLOCK-002](#spec-block-002) |  | ●1 | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-BLOCK-003](#spec-block-003) | ●1 |  |  |  |  |  |  | ○1 | ○3 |  |
| [SPEC-BLOCK-004](#spec-block-004) | ●1 |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-BLOCK-005](#spec-block-005) | ●1 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-BLOCK-008](#spec-block-008) |  |  | ●1 |  |  |  |  |  | ○2 |  |
| [SPEC-BLOCK-006](#spec-block-006) | ●1 | ●1 |  |  |  |  |  | ○1 | ○3 |  |
| [SPEC-BLOCK-007](#spec-block-007) |  | ●1 |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-GANTT-001](#spec-gantt-001) |  | ●1 | ●1 | ●2 |  |  |  | ○2 | ○1 |  |
| [SPEC-GANTT-002](#spec-gantt-002) |  | ●1 | ●1 | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-GANTT-010](#spec-gantt-010) | ●1 | ●1 |  | ●1 |  |  |  | ○1 | ○3 |  |
| [SPEC-GANTT-003](#spec-gantt-003) | ●1 |  |  | ●2 |  |  |  | ○1 | ○3 |  |
| [SPEC-GANTT-004](#spec-gantt-004) | ●1 | ●1 |  | ●2 |  |  |  | ○1 | ○3 |  |
| [SPEC-GANTT-005](#spec-gantt-005) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-GANTT-009](#spec-gantt-009) |  | ●1 |  |  |  |  |  |  | ○1 |  |
| [SPEC-GANTT-008](#spec-gantt-008) |  | ●1 | ●1 |  |  |  |  | ○1 | ○3 |  |
| [SPEC-GANTT-006](#spec-gantt-006) | ●1 | ●1 |  |  |  |  |  | ○3 | ○1 |  |
| [SPEC-GANTT-007](#spec-gantt-007) |  | ●1 |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-LANG-001](#spec-lang-001) | ●1 |  |  | ●1 |  |  | ○1 |  | ○4 |  |
| [SPEC-LANG-002](#spec-lang-002) |  |  |  | ●1 |  |  |  |  | ○1 |  |
| [SPEC-LANG-003](#spec-lang-003) | ●1 |  |  |  |  |  |  |  |  | ○1 |
| [SPEC-LANG-004](#spec-lang-004) |  |  |  |  |  | ●1 | ○1 |  |  |  |
| [SPEC-LANG-005](#spec-lang-005) |  |  |  |  |  | ●3 | ○1 |  |  |  |
| [SPEC-C4-001](#spec-c4-001) |  | ●1 | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-C4-002](#spec-c4-002) |  | ●1 | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-C4-003](#spec-c4-003) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-C4-004](#spec-c4-004) | ●1 |  |  |  |  |  |  | ○1 | ○2 |  |
| [SPEC-C4-005](#spec-c4-005) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-C4-006](#spec-c4-006) | ●1 | ●1 |  |  |  |  |  | ○5 | ○5 |  |
| [SPEC-C4-007](#spec-c4-007) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-C4-008](#spec-c4-008) |  | ●1 | ●1 |  |  |  |  | ○1 | ○2 |  |
| [SPEC-C4-009](#spec-c4-009) | ●1 | ●1 | ●1 | ●1 |  |  |  | ○3 | ○3 |  |
| [SPEC-C4-010](#spec-c4-010) | ●1 | ●1 | ●1 |  |  |  |  | ○3 | ○2 |  |
| [SPEC-GROUP-001](#spec-group-001) | ●1 |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-GROUP-002](#spec-group-002) | ●1 |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-GROUP-003](#spec-group-003) | ●1 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-GROUP-004](#spec-group-004) | ●1 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-GROUP-009](#spec-group-009) | ●1 |  |  | ●1 |  |  |  | ○2 | ○3 |  |
| [SPEC-GROUP-010](#spec-group-010) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-GROUP-011](#spec-group-011) | ●1 | ●1 |  | ●1 |  |  | ○1 | ○2 | ○4 |  |
| [SPEC-GROUP-005](#spec-group-005) | ●1 | ●1 |  | ●1 |  |  |  | ○3 | ○3 |  |
| [SPEC-GROUP-006](#spec-group-006) | ●1 |  |  | ●1 |  |  |  | ○2 | ○4 |  |
| [SPEC-GROUP-007](#spec-group-007) | ●1 |  |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-GROUP-008](#spec-group-008) | ●1 | ●1 |  |  |  |  |  | ○2 | ○2 |  |
| [SPEC-JOURNEY-001](#spec-journey-001) |  | ●1 | ●1 | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-JOURNEY-002](#spec-journey-002) |  | ●1 |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-JOURNEY-003](#spec-journey-003) | ●1 |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-JOURNEY-004](#spec-journey-004) | ●1 |  |  |  |  |  |  | ○1 | ○2 |  |
| [SPEC-JOURNEY-005](#spec-journey-005) | ●1 |  |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-JOURNEY-006](#spec-journey-006) | ●1 | ●1 |  |  |  |  |  | ○1 | ○3 |  |
| [SPEC-JOURNEY-007](#spec-journey-007) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-JOURNEY-008](#spec-journey-008) |  | ●1 | ●1 |  |  |  |  | ○1 | ○2 |  |
| [SPEC-NOTE-001](#spec-note-001) |  | ●1 | ●3 | ●1 |  |  | ○1 | ○2 | ○3 |  |
| [SPEC-NOTE-002](#spec-note-002) |  |  |  | ●1 |  |  |  | ○2 | ○3 |  |
| [SPEC-NOTE-003](#spec-note-003) | ●2 |  |  | ●1 |  |  |  | ○2 | ○1 |  |
| [SPEC-NOTE-004](#spec-note-004) |  |  |  | ●1 |  |  |  | ○2 | ○1 |  |
| [SPEC-NOTE-006](#spec-note-006) |  | ●1 |  |  |  |  |  | ○1 | ○1 |  |
| [SPEC-NOTE-005](#spec-note-005) | ●1 | ●1 |  |  |  |  |  | ○2 | ○1 |  |
| [SPEC-REQUIREMENT-001](#spec-requirement-001) |  | ●1 | ●1 | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-REQUIREMENT-002](#spec-requirement-002) |  | ●1 | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-REQUIREMENT-003](#spec-requirement-003) | ●1 |  |  |  |  |  |  | ○1 | ○3 |  |
| [SPEC-REQUIREMENT-004](#spec-requirement-004) | ●1 |  |  | ●2 |  |  |  | ○1 | ○2 |  |
| [SPEC-REQUIREMENT-005](#spec-requirement-005) | ●1 |  |  | ●1 |  |  |  | ○2 | ○2 |  |
| [SPEC-REQUIREMENT-006](#spec-requirement-006) | ●1 | ●1 |  |  |  |  |  | ○4 | ○4 |  |
| [SPEC-REQUIREMENT-007](#spec-requirement-007) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-REQUIREMENT-008](#spec-requirement-008) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-SWIMLANE-001](#spec-swimlane-001) |  | ●1 | ●1 |  |  |  |  | ○2 | ○1 |  |
| [SPEC-SWIMLANE-002](#spec-swimlane-002) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-SWIMLANE-003](#spec-swimlane-003) |  |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-SWIMLANE-004](#spec-swimlane-004) | ●1 |  |  | ●2 |  |  |  | ○1 | ○3 |  |
| [SPEC-SWIMLANE-005](#spec-swimlane-005) | ●1 |  |  | ●2 |  |  |  | ○2 | ○2 |  |
| [SPEC-SWIMLANE-006](#spec-swimlane-006) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-SWIMLANE-007](#spec-swimlane-007) |  | ●1 |  |  |  |  |  | ○3 | ○1 |  |
| [SPEC-SWIMLANE-008](#spec-swimlane-008) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-TIMELINE-001](#spec-timeline-001) |  | ●1 | ●1 | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-TIMELINE-002](#spec-timeline-002) |  | ●2 |  | ●1 |  |  |  | ○1 | ○1 |  |
| [SPEC-TIMELINE-003](#spec-timeline-003) | ●1 |  |  | ●2 |  |  |  | ○1 | ○1 |  |
| [SPEC-TIMELINE-004](#spec-timeline-004) | ●1 |  |  | ●2 |  |  |  | ○1 | ○2 |  |
| [SPEC-TIMELINE-005](#spec-timeline-005) | ●1 |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-TIMELINE-006](#spec-timeline-006) | ●1 | ●1 |  |  |  |  |  | ○2 | ○3 |  |
| [SPEC-TIMELINE-007](#spec-timeline-007) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-TIMELINE-008](#spec-timeline-008) |  | ●2 | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-USECASE-001](#spec-usecase-001) |  |  | ●1 |  |  |  |  | ○1 | ○2 |  |
| [SPEC-USECASE-002](#spec-usecase-002) |  | ●1 | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-USECASE-003](#spec-usecase-003) | ●1 |  |  |  |  |  |  | ○1 | ○2 |  |
| [SPEC-USECASE-004](#spec-usecase-004) | ●1 |  |  | ●1 |  |  |  | ○1 | ○2 |  |
| [SPEC-USECASE-005](#spec-usecase-005) | ●1 |  |  | ●2 |  |  |  | ○1 | ○2 |  |
| [SPEC-USECASE-006](#spec-usecase-006) | ●1 | ●1 |  |  |  |  |  | ○4 | ○2 |  |
| [SPEC-USECASE-007](#spec-usecase-007) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-USECASE-008](#spec-usecase-008) |  |  | ●1 |  |  |  |  | ○1 | ○1 |  |
| [SPEC-ARCH-001](#spec-arch-001) |  |  |  |  |  |  |  |  |  | ○1 |
| [SPEC-ARCH-002](#spec-arch-002) |  |  |  |  |  | ●1 | ○2 |  |  |  |
| [SPEC-ARCH-003](#spec-arch-003) |  |  |  |  |  | ●1 | ○1 |  |  |  |
| [SPEC-ARCH-004](#spec-arch-004) |  |  |  |  |  |  |  |  | ○1 | ○1 |
| [SPEC-ARCH-005](#spec-arch-005) |  |  |  |  |  |  |  |  |  | ○1 |
| [SPEC-ARCH-006](#spec-arch-006) |  |  |  |  |  |  |  |  |  | ○1 |
| [SPEC-ARCH-007](#spec-arch-007) |  |  |  |  |  | ●1 |  |  |  | ○2 |

## 4. 実装 → 仕様

コードを変えるときに、どの仕様に影響するかを調べるための逆引き。

| ファイル | 仕様 |
|---|---|
| [spec/tools/languages.ts](../../spec/tools/languages.ts) | [SPEC-LANG-005](#spec-lang-005) |
| [spec/tools/pages.ts](../../spec/tools/pages.ts) | [SPEC-ARCH-003](#spec-arch-003)、[SPEC-LANG-004](#spec-lang-004) |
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
| [src/adapters/mermaid-layout.ts](../../src/adapters/mermaid-layout.ts) | [SPEC-CLASS-002](#spec-class-002)、[SPEC-MIND-001](#spec-mind-001)、[SPEC-NOTE-001](#spec-note-001)、[SPEC-SWIMLANE-001](#spec-swimlane-001)、[SPEC-SWIMLANE-002](#spec-swimlane-002)、[SPEC-VIEW-006](#spec-view-006)、[SPEC-VIEW-007](#spec-view-007)、[SPEC-VIEW-016](#spec-view-016) |
| [src/adapters/mermaid-parser.ts](../../src/adapters/mermaid-parser.ts) | [SPEC-EDIT-017](#spec-edit-017)、[SPEC-EDIT-021](#spec-edit-021)、[SPEC-MOVE-002](#spec-move-002)、[SPEC-SWIMLANE-006](#spec-swimlane-006)、[SPEC-VIEW-002](#spec-view-002)、[SPEC-VIEW-003](#spec-view-003)、[SPEC-VIEW-006](#spec-view-006)、[SPEC-VIEW-012](#spec-view-012) |
| [src/adapters/mermaid-renderer.ts](../../src/adapters/mermaid-renderer.ts) | [SPEC-BLOCK-008](#spec-block-008)、[SPEC-C4-008](#spec-c4-008)、[SPEC-CLASS-008](#spec-class-008)、[SPEC-ER-008](#spec-er-008)、[SPEC-EXPORT-004](#spec-export-004)、[SPEC-EXPORT-006](#spec-export-006)、[SPEC-GANTT-008](#spec-gantt-008)、[SPEC-JOURNEY-008](#spec-journey-008)、[SPEC-MIND-008](#spec-mind-008)、[SPEC-REQUIREMENT-008](#spec-requirement-008)、[SPEC-SEQ-008](#spec-seq-008)、[SPEC-STATE-008](#spec-state-008)、[SPEC-SWIMLANE-008](#spec-swimlane-008)、[SPEC-TIMELINE-008](#spec-timeline-008)、[SPEC-USECASE-008](#spec-usecase-008) |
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
| [src/application/diagram-svg.ts](../../src/application/diagram-svg.ts) | [SPEC-CLASS-008](#spec-class-008)、[SPEC-ER-008](#spec-er-008)、[SPEC-EXPORT-001](#spec-export-001)、[SPEC-GANTT-008](#spec-gantt-008)、[SPEC-JOURNEY-008](#spec-journey-008)、[SPEC-MIND-008](#spec-mind-008)、[SPEC-NOTE-006](#spec-note-006)、[SPEC-SEQ-014](#spec-seq-014)、[SPEC-SEQ-017](#spec-seq-017)、[SPEC-TIMELINE-008](#spec-timeline-008) |
| [src/application/diagram-view.ts](../../src/application/diagram-view.ts) | [SPEC-BLOCK-007](#spec-block-007)、[SPEC-CLASS-007](#spec-class-007)、[SPEC-ER-007](#spec-er-007)、[SPEC-GANTT-007](#spec-gantt-007)、[SPEC-MIND-007](#spec-mind-007)、[SPEC-SEQ-007](#spec-seq-007)、[SPEC-STATE-007](#spec-state-007)、[SPEC-VIEW-011](#spec-view-011)、[SPEC-VIEW-013](#spec-view-013)、[SPEC-VIEW-027](#spec-view-027) |
| [src/application/document-link.ts](../../src/application/document-link.ts) | [SPEC-VSC-004](#spec-vsc-004)、[SPEC-VSC-005](#spec-vsc-005)、[SPEC-VSC-006](#spec-vsc-006)、[SPEC-VSC-007](#spec-vsc-007)、[SPEC-VSC-008](#spec-vsc-008)、[SPEC-VSC-019](#spec-vsc-019) |
| [src/application/edit-check.ts](../../src/application/edit-check.ts) | [SPEC-VIEW-026](#spec-view-026) |
| [src/application/entity-box.ts](../../src/application/entity-box.ts) | [SPEC-ER-001](#spec-er-001) |
| [src/application/er-edit-check.ts](../../src/application/er-edit-check.ts) | [SPEC-ER-006](#spec-er-006) |
| [src/application/find-text.ts](../../src/application/find-text.ts) | [SPEC-VIEW-018](#spec-view-018) |
| [src/application/frame-shape.ts](../../src/application/frame-shape.ts) | [SPEC-CLASS-001](#spec-class-001)、[SPEC-SEQ-014](#spec-seq-014)、[SPEC-SWIMLANE-001](#spec-swimlane-001)、[SPEC-VIEW-016](#spec-view-016) |
| [src/application/gantt-edit-check.ts](../../src/application/gantt-edit-check.ts) | [SPEC-GANTT-006](#spec-gantt-006)、[SPEC-GANTT-010](#spec-gantt-010) |
| [src/application/gantt-layout.ts](../../src/application/gantt-layout.ts) | [SPEC-GANTT-001](#spec-gantt-001)、[SPEC-GANTT-004](#spec-gantt-004)、[SPEC-GANTT-009](#spec-gantt-009) |
| [src/application/gantt-shape.ts](../../src/application/gantt-shape.ts) | [SPEC-GANTT-002](#spec-gantt-002) |
| [src/application/geometry.ts](../../src/application/geometry.ts) | [SPEC-SEQ-002](#spec-seq-002)、[SPEC-VIEW-007](#spec-view-007)、[SPEC-VIEW-015](#spec-view-015) |
| [src/application/group-edit-check.ts](../../src/application/group-edit-check.ts) | [SPEC-GROUP-005](#spec-group-005) |
| [src/application/image-file.ts](../../src/application/image-file.ts) | [SPEC-EXPORT-001](#spec-export-001)、[SPEC-EXPORT-005](#spec-export-005)、[SPEC-VSC-009](#spec-vsc-009)、[SPEC-VSC-010](#spec-vsc-010) |
| [src/application/journey-edit-check.ts](../../src/application/journey-edit-check.ts) | [SPEC-JOURNEY-006](#spec-journey-006) |
| [src/application/journey-layout.ts](../../src/application/journey-layout.ts) | [SPEC-JOURNEY-001](#spec-journey-001)、[SPEC-JOURNEY-002](#spec-journey-002) |
| [src/application/line-endings.ts](../../src/application/line-endings.ts) | [SPEC-FILE-002](#spec-file-002) |
| [src/application/markdown-block.ts](../../src/application/markdown-block.ts) | [SPEC-VSC-014](#spec-vsc-014)、[SPEC-VSC-015](#spec-vsc-015)、[SPEC-VSC-016](#spec-vsc-016)、[SPEC-VSC-017](#spec-vsc-017)、[SPEC-VSC-018](#spec-vsc-018)、[SPEC-VSC-019](#spec-vsc-019) |
| [src/application/markdown-link.ts](../../src/application/markdown-link.ts) | [SPEC-VSC-015](#spec-vsc-015)、[SPEC-VSC-016](#spec-vsc-016)、[SPEC-VSC-017](#spec-vsc-017) |
| [src/application/mindmap-edit-check.ts](../../src/application/mindmap-edit-check.ts) | [SPEC-MIND-006](#spec-mind-006) |
| [src/application/minimap.ts](../../src/application/minimap.ts) | [SPEC-VIEW-028](#spec-view-028)、[SPEC-VIEW-029](#spec-view-029) |
| [src/application/note-check.ts](../../src/application/note-check.ts) | [SPEC-NOTE-005](#spec-note-005) |
| [src/application/one-change-check.ts](../../src/application/one-change-check.ts) | [SPEC-EDIT-015](#spec-edit-015)、[SPEC-EDIT-018](#spec-edit-018)、[SPEC-EDIT-019](#spec-edit-019)、[SPEC-EDIT-020](#spec-edit-020)、[SPEC-EDIT-023](#spec-edit-023) |
| [src/application/placement.ts](../../src/application/placement.ts) | [SPEC-GROUP-011](#spec-group-011)、[SPEC-MOVE-002](#spec-move-002)、[SPEC-MOVE-003](#spec-move-003)、[SPEC-VIEW-017](#spec-view-017) |
| [src/application/removal-check.ts](../../src/application/removal-check.ts) | [SPEC-EDIT-013](#spec-edit-013) |
| [src/application/requirement-box.ts](../../src/application/requirement-box.ts) | [SPEC-REQUIREMENT-001](#spec-requirement-001) |
| [src/application/requirement-edit-check.ts](../../src/application/requirement-edit-check.ts) | [SPEC-REQUIREMENT-006](#spec-requirement-006) |
| [src/application/route-path.ts](../../src/application/route-path.ts) | [SPEC-CLASS-002](#spec-class-002)、[SPEC-EDIT-017](#spec-edit-017)、[SPEC-ER-002](#spec-er-002)、[SPEC-REQUIREMENT-002](#spec-requirement-002)、[SPEC-SEQ-015](#spec-seq-015)、[SPEC-USECASE-002](#spec-usecase-002)、[SPEC-VIEW-008](#spec-view-008) |
| [src/application/selection-name.ts](../../src/application/selection-name.ts) | [SPEC-VIEW-032](#spec-view-032) |
| [src/application/sequence-edit-check.ts](../../src/application/sequence-edit-check.ts) | [SPEC-SEQ-006](#spec-seq-006) |
| [src/application/sequence-frame-shape.ts](../../src/application/sequence-frame-shape.ts) | [SPEC-SEQ-012](#spec-seq-012) |
| [src/application/sequence-layout.ts](../../src/application/sequence-layout.ts) | [SPEC-NOTE-001](#spec-note-001)、[SPEC-SEQ-002](#spec-seq-002)、[SPEC-SEQ-009](#spec-seq-009)、[SPEC-SEQ-010](#spec-seq-010)、[SPEC-SEQ-012](#spec-seq-012)、[SPEC-SEQ-014](#spec-seq-014)、[SPEC-SEQ-022](#spec-seq-022) |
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
| [src/domain/message-arrow.ts](../../src/domain/message-arrow.ts) | [SPEC-SEQ-016](#spec-seq-016) |
| [src/domain/mindmap-edit.ts](../../src/domain/mindmap-edit.ts) | [SPEC-MIND-002](#spec-mind-002)、[SPEC-MIND-003](#spec-mind-003)、[SPEC-MIND-004](#spec-mind-004)、[SPEC-MIND-005](#spec-mind-005)、[SPEC-MIND-006](#spec-mind-006)、[SPEC-MIND-011](#spec-mind-011) |
| [src/domain/mindmap-fold.ts](../../src/domain/mindmap-fold.ts) | [SPEC-MIND-012](#spec-mind-012)、[SPEC-MIND-013](#spec-mind-013)、[SPEC-MIND-014](#spec-mind-014) |
| [src/domain/namespace-edit.ts](../../src/domain/namespace-edit.ts) | [SPEC-CLASS-012](#spec-class-012)、[SPEC-CLASS-013](#spec-class-013)、[SPEC-CLASS-014](#spec-class-014) |
| [src/domain/node-shape.ts](../../src/domain/node-shape.ts) | [SPEC-EDIT-020](#spec-edit-020)、[SPEC-EDIT-021](#spec-edit-021) |
| [src/domain/note-edit.ts](../../src/domain/note-edit.ts) | [SPEC-NOTE-003](#spec-note-003)、[SPEC-NOTE-005](#spec-note-005) |
| [src/domain/plan-edit.ts](../../src/domain/plan-edit.ts) | [SPEC-EDIT-001](#spec-edit-001)、[SPEC-EDIT-004](#spec-edit-004)、[SPEC-EDIT-005](#spec-edit-005)、[SPEC-EDIT-006](#spec-edit-006)、[SPEC-EDIT-007](#spec-edit-007)、[SPEC-EDIT-013](#spec-edit-013)、[SPEC-MOVE-001](#spec-move-001)、[SPEC-MOVE-005](#spec-move-005) |
| [src/domain/reconnect.ts](../../src/domain/reconnect.ts) | [SPEC-EDIT-014](#spec-edit-014)、[SPEC-EDIT-015](#spec-edit-015)、[SPEC-EDIT-016](#spec-edit-016) |
| [src/domain/remove.ts](../../src/domain/remove.ts) | [SPEC-EDIT-010](#spec-edit-010)、[SPEC-GROUP-007](#spec-group-007)、[SPEC-MOVE-006](#spec-move-006) |
| [src/domain/requirement-edit.ts](../../src/domain/requirement-edit.ts) | [SPEC-REQUIREMENT-003](#spec-requirement-003)、[SPEC-REQUIREMENT-004](#spec-requirement-004)、[SPEC-REQUIREMENT-005](#spec-requirement-005)、[SPEC-REQUIREMENT-006](#spec-requirement-006) |
| [src/domain/sequence-box.ts](../../src/domain/sequence-box.ts) | [SPEC-SEQ-018](#spec-seq-018)、[SPEC-SEQ-019](#spec-seq-019)、[SPEC-SEQ-020](#spec-seq-020)、[SPEC-SEQ-023](#spec-seq-023) |
| [src/domain/sequence-edit.ts](../../src/domain/sequence-edit.ts) | [SPEC-SEQ-003](#spec-seq-003)、[SPEC-SEQ-004](#spec-seq-004)、[SPEC-SEQ-005](#spec-seq-005)、[SPEC-SEQ-006](#spec-seq-006)、[SPEC-SEQ-011](#spec-seq-011)、[SPEC-SEQ-022](#spec-seq-022) |
| [src/domain/sequence-frame.ts](../../src/domain/sequence-frame.ts) | [SPEC-SEQ-006](#spec-seq-006)、[SPEC-SEQ-013](#spec-seq-013) |
| [src/domain/state-edit.ts](../../src/domain/state-edit.ts) | [SPEC-STATE-003](#spec-state-003)、[SPEC-STATE-004](#spec-state-004)、[SPEC-STATE-005](#spec-state-005)、[SPEC-STATE-006](#spec-state-006) |
| [src/domain/swimlane-edit.ts](../../src/domain/swimlane-edit.ts) | [SPEC-SWIMLANE-004](#spec-swimlane-004)、[SPEC-SWIMLANE-005](#spec-swimlane-005) |
| [src/domain/text.ts](../../src/domain/text.ts) | [SPEC-LANG-001](#spec-lang-001)、[SPEC-LANG-003](#spec-lang-003) |
| [src/domain/timeline-edit.ts](../../src/domain/timeline-edit.ts) | [SPEC-TIMELINE-003](#spec-timeline-003)、[SPEC-TIMELINE-004](#spec-timeline-004)、[SPEC-TIMELINE-005](#spec-timeline-005)、[SPEC-TIMELINE-006](#spec-timeline-006) |
| [src/domain/usecase-edit.ts](../../src/domain/usecase-edit.ts) | [SPEC-USECASE-003](#spec-usecase-003)、[SPEC-USECASE-004](#spec-usecase-004)、[SPEC-USECASE-005](#spec-usecase-005)、[SPEC-USECASE-006](#spec-usecase-006) |
| [src/ui/App.tsx](../../src/ui/App.tsx) | [SPEC-FILE-001](#spec-file-001)、[SPEC-FILE-004](#spec-file-004)、[SPEC-FILE-005](#spec-file-005)、[SPEC-FILE-007](#spec-file-007)、[SPEC-FILE-008](#spec-file-008)、[SPEC-HIST-001](#spec-hist-001)、[SPEC-VIEW-001](#spec-view-001) |
| [src/ui/ArrowTools.tsx](../../src/ui/ArrowTools.tsx) | [SPEC-EDIT-018](#spec-edit-018) |
| [src/ui/BranchLine.tsx](../../src/ui/BranchLine.tsx) | [SPEC-MIND-009](#spec-mind-009)、[SPEC-MIND-010](#spec-mind-010) |
| [src/ui/C4BoundaryTools.tsx](../../src/ui/C4BoundaryTools.tsx) | [SPEC-C4-009](#spec-c4-009) |
| [src/ui/CodeEditor.tsx](../../src/ui/CodeEditor.tsx) | [SPEC-HIST-001](#spec-hist-001)、[SPEC-VIEW-005](#spec-view-005)、[SPEC-VIEW-012](#spec-view-012)、[SPEC-VIEW-021](#spec-view-021)、[SPEC-VIEW-023](#spec-view-023) |
| [src/ui/Diagram.tsx](../../src/ui/Diagram.tsx) | [SPEC-BLOCK-004](#spec-block-004)、[SPEC-BLOCK-005](#spec-block-005)、[SPEC-CLASS-001](#spec-class-001)、[SPEC-CLASS-002](#spec-class-002)、[SPEC-CLASS-003](#spec-class-003)、[SPEC-CLASS-004](#spec-class-004)、[SPEC-CLASS-009](#spec-class-009)、[SPEC-CLASS-010](#spec-class-010)、[SPEC-CLASS-011](#spec-class-011)、[SPEC-EDIT-001](#spec-edit-001)、[SPEC-EDIT-004](#spec-edit-004)、[SPEC-EDIT-005](#spec-edit-005)、[SPEC-EDIT-007](#spec-edit-007)、[SPEC-EDIT-008](#spec-edit-008)、[SPEC-EDIT-009](#spec-edit-009)、[SPEC-ER-009](#spec-er-009)、[SPEC-ER-010](#spec-er-010)、[SPEC-GANTT-003](#spec-gantt-003)、[SPEC-GANTT-004](#spec-gantt-004)、[SPEC-GROUP-001](#spec-group-001)、[SPEC-GROUP-002](#spec-group-002)、[SPEC-GROUP-003](#spec-group-003)、[SPEC-GROUP-004](#spec-group-004)、[SPEC-GROUP-006](#spec-group-006)、[SPEC-GROUP-009](#spec-group-009)、[SPEC-GROUP-011](#spec-group-011)、[SPEC-MIND-002](#spec-mind-002)、[SPEC-MIND-004](#spec-mind-004)、[SPEC-MIND-009](#spec-mind-009)、[SPEC-MIND-010](#spec-mind-010)、[SPEC-MIND-012](#spec-mind-012)、[SPEC-MIND-014](#spec-mind-014)、[SPEC-MOVE-001](#spec-move-001)、[SPEC-MOVE-003](#spec-move-003)、[SPEC-MOVE-004](#spec-move-004)、[SPEC-MOVE-005](#spec-move-005)、[SPEC-NOTE-001](#spec-note-001)、[SPEC-NOTE-002](#spec-note-002)、[SPEC-NOTE-003](#spec-note-003)、[SPEC-NOTE-004](#spec-note-004)、[SPEC-SEQ-002](#spec-seq-002)、[SPEC-SEQ-003](#spec-seq-003)、[SPEC-SEQ-004](#spec-seq-004)、[SPEC-SEQ-010](#spec-seq-010)、[SPEC-SEQ-011](#spec-seq-011)、[SPEC-SEQ-012](#spec-seq-012)、[SPEC-SEQ-013](#spec-seq-013)、[SPEC-SEQ-014](#spec-seq-014)、[SPEC-SEQ-017](#spec-seq-017)、[SPEC-SEQ-021](#spec-seq-021)、[SPEC-SEQ-023](#spec-seq-023)、[SPEC-STATE-002](#spec-state-002)、[SPEC-STATE-003](#spec-state-003)、[SPEC-STATE-004](#spec-state-004)、[SPEC-SWIMLANE-005](#spec-swimlane-005)、[SPEC-VIEW-008](#spec-view-008)、[SPEC-VIEW-009](#spec-view-009)、[SPEC-VIEW-015](#spec-view-015)、[SPEC-VIEW-016](#spec-view-016)、[SPEC-VIEW-017](#spec-view-017)、[SPEC-VIEW-018](#spec-view-018)、[SPEC-VIEW-019](#spec-view-019)、[SPEC-VIEW-020](#spec-view-020)、[SPEC-VIEW-024](#spec-view-024)、[SPEC-VIEW-025](#spec-view-025)、[SPEC-VIEW-028](#spec-view-028)、[SPEC-VIEW-031](#spec-view-031)、[SPEC-VIEW-032](#spec-view-032)、[SPEC-VIEW-033](#spec-view-033) |
| [src/ui/EdgeEnds.tsx](../../src/ui/EdgeEnds.tsx) | [SPEC-EDIT-014](#spec-edit-014)、[SPEC-EDIT-016](#spec-edit-016) |
| [src/ui/EmbeddedApp.tsx](../../src/ui/EmbeddedApp.tsx) | [SPEC-VSC-004](#spec-vsc-004)、[SPEC-VSC-005](#spec-vsc-005)、[SPEC-VSC-006](#spec-vsc-006)、[SPEC-VSC-007](#spec-vsc-007) |
| [src/ui/FindBar.tsx](../../src/ui/FindBar.tsx) | [SPEC-VIEW-019](#spec-view-019)、[SPEC-VIEW-020](#spec-view-020) |
| [src/ui/FrameChoice.tsx](../../src/ui/FrameChoice.tsx) | [SPEC-CLASS-012](#spec-class-012)、[SPEC-SWIMLANE-004](#spec-swimlane-004)、[SPEC-USECASE-005](#spec-usecase-005) |
| [src/ui/GanttTools.tsx](../../src/ui/GanttTools.tsx) | [SPEC-GANTT-010](#spec-gantt-010) |
| [src/ui/GanttViews.tsx](../../src/ui/GanttViews.tsx) | [SPEC-GANTT-001](#spec-gantt-001)、[SPEC-GANTT-002](#spec-gantt-002)、[SPEC-GANTT-004](#spec-gantt-004) |
| [src/ui/JourneyViews.tsx](../../src/ui/JourneyViews.tsx) | [SPEC-JOURNEY-001](#spec-journey-001)、[SPEC-JOURNEY-002](#spec-journey-002)、[SPEC-JOURNEY-003](#spec-journey-003)、[SPEC-JOURNEY-005](#spec-journey-005) |
| [src/ui/LabelField.tsx](../../src/ui/LabelField.tsx) | [SPEC-EDIT-002](#spec-edit-002)、[SPEC-EDIT-003](#spec-edit-003) |
| [src/ui/MessageLine.tsx](../../src/ui/MessageLine.tsx) | [SPEC-SEQ-021](#spec-seq-021) |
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
| [src/ui/use-diagram.ts](../../src/ui/use-diagram.ts) | [SPEC-CLASS-006](#spec-class-006)、[SPEC-EDIT-012](#spec-edit-012)、[SPEC-EDIT-013](#spec-edit-013)、[SPEC-EDIT-024](#spec-edit-024)、[SPEC-GANTT-003](#spec-gantt-003)、[SPEC-GROUP-005](#spec-group-005)、[SPEC-MIND-002](#spec-mind-002)、[SPEC-MIND-011](#spec-mind-011)、[SPEC-MIND-012](#spec-mind-012)、[SPEC-MIND-015](#spec-mind-015)、[SPEC-SEQ-006](#spec-seq-006)、[SPEC-STATE-006](#spec-state-006)、[SPEC-VIEW-004](#spec-view-004)、[SPEC-VIEW-011](#spec-view-011)、[SPEC-VIEW-012](#spec-view-012)、[SPEC-VIEW-021](#spec-view-021)、[SPEC-VIEW-023](#spec-view-023)、[SPEC-VIEW-024](#spec-view-024)、[SPEC-VIEW-025](#spec-view-025) |
| [src/ui/use-images.tsx](../../src/ui/use-images.tsx) | [SPEC-EXPORT-001](#spec-export-001)、[SPEC-EXPORT-003](#spec-export-003)、[SPEC-EXPORT-007](#spec-export-007)、[SPEC-EXPORT-009](#spec-export-009)、[SPEC-VSC-009](#spec-vsc-009)、[SPEC-VSC-010](#spec-vsc-010) |
| [src/vscode/extension.ts](../../src/vscode/extension.ts) | [SPEC-VSC-001](#spec-vsc-001)、[SPEC-VSC-002](#spec-vsc-002)、[SPEC-VSC-003](#spec-vsc-003)、[SPEC-VSC-006](#spec-vsc-006)、[SPEC-VSC-009](#spec-vsc-009)、[SPEC-VSC-010](#spec-vsc-010)、[SPEC-VSC-013](#spec-vsc-013)、[SPEC-VSC-014](#spec-vsc-014)、[SPEC-VSC-019](#spec-vsc-019) |
| [src/vscode/highlight.ts](../../src/vscode/highlight.ts) | [SPEC-VIEW-022](#spec-view-022)、[SPEC-VSC-018](#spec-vsc-018) |
| [src/vscode/problems.ts](../../src/vscode/problems.ts) | [SPEC-VSC-011](#spec-vsc-011) |
