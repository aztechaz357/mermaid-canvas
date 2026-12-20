# Mermaid Canvas

[English](https://github.com/aztechaz357/mermaid-canvas/blob/main/extension/README.md) | **日本語**

Mermaid のフローチャートを、コードと図の両方から編集する VS Code の拡張機能です。

`.mmd` か `.mermaid` のファイルを開くと、右に図が出ます。自動で開きたくないときは、設定の `mermaidCanvas.openAutomatically` をオフにし、エディタの右上の「図を横に開く」を使います。

コードを変えると図が変わり、図を変えるとコードの該当箇所だけが変わります。保存と「元に戻す」は、VS Code のものをそのまま使います。

| 操作 | 方法 |
|---|---|
| ノードを足す | 図の上の「+ 四角」「+ 角丸」「+ ひし形」「+ 丸」「+ 円柱」 |
| つなぐ | ノードの端の丸から引いて、別のノードの上で離す |
| 文字を変える | ノードか矢印をダブルクリック |
| 動かす | ノードをドラッグ |
| 消す | 選んで Delete |
| 画像にする | 図の上の「↓ SVG」「↓ PNG」。見えている配置のまま、選んだ場所に保存する |
| GitHub などでの見え方を確かめる | 「Mermaid で確認」。本物の Mermaid で描いた図を見て、画像にもできる |

対応している図と書き方は、[対応している図](https://github.com/aztechaz357/mermaid-canvas/blob/main/README.ja.md#対応している図)を見てください。フローチャートのほか、DFD も書けます。
