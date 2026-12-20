# mermaid-canvas

[English](README.md) | **日本語**

Mermaid の図を、コードと図の両方から編集できるエディタです。VS Code の拡張機能と、[ブラウザ版](https://aztechaz357.github.io/mermaid-canvas/app/index.html)があります。

**開発中です。** ボタンと知らせは、ブラウザか VS Code の表示言語が日本語なら日本語、それ以外なら英語で出ます。進み具合は [Issue](https://github.com/aztechaz357/mermaid-canvas/issues) を見てください。

- コードを変えると図が変わり、図を変えるとコードの該当箇所だけが変わります。コメントや `style` は消えません
- ノードの追加・接続・移動・削除と、文字の変更が図からできます
- 見えている配置のまま、SVG と PNG に書き出せます。本物の Mermaid で描いた見え方も確かめられます
- 図の内容を外部に送りません

## 対応している図

| 図 | 状態 |
|---|---|
| フローチャート（`flowchart`、`graph`） | ✅ 対応 |
| DFD（データフロー図） | ✅ フローチャートとして書く（[例](#dfd-の書き方)） |
| 状態遷移図（`stateDiagram-v2`） | ✅ 対応（[くわしく](#状態遷移図の書き方)） |
| シーケンス図（`sequenceDiagram`） | ✅ 対応（[くわしく](#シーケンス図の書き方)） |
| クラス図、ER 図、ガントチャート、円グラフ、マインドマップ、タイムライン、Git グラフ、ユーザージャーニー、C4 図、サンキー図、ブロック図など、ほかのすべて | ❌ 未対応 |

未対応の図を開くと誤りとして知らせ、ファイルは変えません。

### フローチャートの書き方

| 書き方 | 図での表示 | 図からの編集 |
|---|---|---|
| 四角 `[ ]`、角丸 `( )`、ひし形 `{ }`、丸 `(( ))`、円柱 `[( )]` | ✅ | ✅ |
| `([ ])` や `{{ }}` など、ほかの形 | ⚠️ 点線の四角で出る | ✅ 新しく足すことはできない |
| 矢印 `-->` と、その文字 | ✅ | ✅ |
| `---`、`-.->`、`==>` など、ほかの線 | ⚠️ 点線の矢印で出る | ✅ 新しく引くことはできない |
| 向き（`TB`、`TD`、`BT`、`LR`、`RL`） | ✅ | ❌ コードで変える |
| サブグラフ | ⚠️ 中のノードだけ。枠は出ない | ❌ コードで変える |
| 色（`style`、`classDef`、`linkStyle`） | ❌ | ❌ コードには残る |
| Markdown・HTML のラベル | ⚠️ ただの文字で出る | ❌ コードで変える |
| コメント（`%%`） | — | コードに残る |

### 状態遷移図の書き方

| 書き方 | 図での表示 | 図からの編集 |
|---|---|---|
| 状態 `A`、`A : 文字`、`state "文字" as A` | ✅ | ✅ |
| 開始と終了 `[*]` | ✅ | ✅ 状態を選んで、ボタンでつなぐ |
| 矢印 `-->` と、その文字 | ✅ | ✅ |
| `<<choice>>`、`<<fork>>`、`<<join>>` | ✅ | ✅ 新しく足すことはできない |
| 入れ子の状態 | ⚠️ 中の状態だけ。枠は出ない | ⚠️ 枠そのものはコードで変える |
| メモ（`note`） | ❌ | ❌ コードには残る |
| 位置 | — | ❌ Mermaid に、状態遷移図の位置の書き方がない |
| 色（`style`、`classDef`、`class`） | ❌ | ❌ コードには残る |

### シーケンス図の書き方

| 書き方 | 図での表示 | 図からの編集 |
|---|---|---|
| `participant`、`actor` と、`as` の名前 | ✅ | ✅ 左右の順番も変えられる |
| メッセージ `->>` | ✅ | ✅ 上下の順番も変えられる |
| メッセージ `-->>`、`->`、`-->` | ✅ | ✅ 新しく足すことと、線の種類を変えることはできない |
| `-x`、`-)` など、ほかの矢印 | ⚠️ 近い形の矢印で出る | ✅ 新しく足すことと、線の種類を変えることはできない |
| `loop`、`alt`、`opt`、`par`、`critical`、`break`、`rect` | ⚠️ 中のメッセージだけ。枠は出ない | ⚠️ 枠そのものはコードで変える |
| 活性（`activate`、`+`、`-`） | ❌ | ⚠️ 始まりと終わりの組が崩れる操作は断る |
| メモ、`box`、`autonumber`、`title` | ❌ | ❌ コードには残る |

安全に書き換えられない操作は、理由を出して断ります。

## DFD の書き方

Mermaid に DFD 専用の書き方はありませんが、フローチャートで書けます。外部実体を四角、プロセスを丸、データストアを円柱にします。

```mermaid
flowchart LR
  C[顧客] -->|注文| P1((1<br>注文を受ける))
  P1 -->|注文データ| D1[(注文台帳)]
  D1 -->|未出荷の注文| P2((2<br>出荷する))
  P2 -->|商品| C
```

## VS Code で使う

[Marketplace の Mermaid Canvas](https://marketplace.visualstudio.com/items?itemName=aztechaz357.mermaid-canvas) から入れるか、VS Code の拡張機能の画面で「Mermaid Canvas」を探します。

```powershell
code --install-extension aztechaz357.mermaid-canvas
```

入れたら `.mmd` ファイルを開くと、右に図が出ます。操作は[拡張機能の説明](extension/README.ja.md)にあります。

## 文書

- [要求仕様書](spec/generated/requirements-spec.ja.md)
- [仕様書](spec/generated/specification.ja.md)
- [アーキテクチャ設計書](docs/design/architecture-design.ja.md)
- [テスト設計書](docs/design/test-design.ja.md)
- [テスト仕様書](spec/generated/test-spec.ja.md)
- [トレーサビリティマトリクス](spec/generated/traceability-matrix.ja.md)
- [拡張機能の公開のしかた](docs/release.ja.md)
- [用語集](GLOSSARY.ja.md)

## 開発

Node.js 24 以降と [just](https://github.com/casey/just) が必要です。

```powershell
npm ci
```

```powershell
just all
```

| コマンド | 内容 |
|---|---|
| `just all` | 整形・静的解析、型検査、テスト、ビルド、ブラウザのテスト、仕様とテストのつながりの検査（Chrome が必要） |
| `just e2e-vscode` | 実際の VS Code でのテスト。はじめの 1 回は、テスト専用の VS Code（約 340 MB）を取得する |
| `just package` | VS Code の拡張機能の配布ファイルを作る |
| `just trace` | 要求仕様書・テスト仕様書・トレーサビリティマトリクスを作り直す |
| `just site` | 文書・カバレッジ・ブラウザ版を 1 つのサイトにまとめる（`dist-site/index.html`） |
| `just fix` | 整形と、自動で直せる指摘の修正 |
| `just dev` | 開発用サーバ（`just` がなければ `npm run dev`） |

## 進め方

1 Issue = 1 つの検証可能な変更とし、失敗するテストを先に書きます。ブランチは `feat/…`、PR には `Closes #番号` を書きます。

## ライセンス

[MIT](LICENSE)
