# Mermaid Canvas

[English](https://github.com/aztechaz357/mermaid-canvas/blob/main/extension/README.md) | **日本語**

Mermaid のフローチャート・状態遷移図・シーケンス図・クラス図を、コードと図の両方から編集する VS Code の拡張機能です。

![コードを1行書くと図に箱が増え、図で文字を変えたり線を引いたりするとコードが変わる様子](https://raw.githubusercontent.com/aztechaz357/mermaid-canvas/main/docs/images/guide.ja.gif)

`.mmd` か `.mermaid` のファイルを開くと、右に図が出ます。自動で開きたくないときは、設定の `mermaidCanvas.openAutomatically` をオフにし、エディタの右上の「図エディタを横に開く」を使います。

コードを変えると図が変わり、図を変えるとコードの該当箇所だけが変わります。保存と「元に戻す」は、VS Code のものをそのまま使います。

| 操作 | 方法 |
|---|---|
| ノードを足す | 図の上の「+ 四角」「+ 角丸」「+ ひし形」「+ 丸」「+ 円柱」 |
| 状態を足す（状態遷移図） | 図の上の「+ 状態」。状態を選ぶと「開始からつなぐ」「終了へつなぐ」が出る |
| シーケンス図を編集する | 「+ 参加者」「+ 人」で足す。メッセージを選んで「上へ」「下へ」、参加者は左右に引くと順番が変わる |
| シーケンス図に条件分岐や繰り返しを付ける | メッセージを選び（**Shift** を押しながらで複数）、「alt で囲む」「opt で囲む」「loop で囲む」を押す。条件はダブルクリックで変える |
| クラス図を編集する | 「+ クラス」で足す。線を選んで「継承」「集約」などを押すと、種類が変わる。属性と操作はコードで変える |
| つなぐ | ノードの端の丸から引いて、別のノードの上で離す |
| 文字を変える | ノードか矢印をダブルクリック |
| 動かす | ノードをドラッグ（状態遷移図とクラス図ではできない） |
| 自動の配置に戻す | 「自動配置に戻す」 |
| 消す | 選んで Delete |
| 画像にする | 図の上の「↓ SVG」「↓ PNG」。見えている配置のまま、選んだ場所に保存する |
| GitHub などでの見え方を確かめる | 「Mermaid で確認」。本物の Mermaid で描いた図を見て、画像にもできる |

本文に誤りがあると、コードに波線が、「問題」の一覧に理由が出ます。図を閉じていても働きます。

ボタンと知らせは、VS Code の表示言語が日本語なら日本語、それ以外なら英語で出ます。

対応している図と書き方は、[対応している図](https://github.com/aztechaz357/mermaid-canvas/blob/main/README.ja.md#対応している図)を見てください。DFD もフローチャートとして書けます。

## 通信とライセンス

ネットワークがなくても動き、外部には何も送りません。[MIT ライセンス](https://github.com/aztechaz357/mermaid-canvas/blob/main/LICENSE)で公開しています。同梱しているライブラリのライセンスは、拡張機能の `dist/licenses.md` にあります。

不具合と要望は [Issue](https://github.com/aztechaz357/mermaid-canvas/issues) へ、変更点は[変更履歴](https://github.com/aztechaz357/mermaid-canvas/blob/main/extension/CHANGELOG.ja.md)にあります。
