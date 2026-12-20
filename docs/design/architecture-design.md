# 設計書: Mermaid の図を GUI で操作できるエディタ

| 項目 | 内容 |
|---|---|
| 状態 | **決定（2026-12-20）。8 章の順に実装する** |
| 対象 | `mermaid-canvas`（ブラウザで動くエディタ。最初はフローチャートだけ） |
| 関連文書 | [用語集](../../GLOSSARY.md) |

## 1. 目的

Mermaid のコードと図を左右に並べ、どちらを編集しても、もう一方に反映されるエディタを作る。

守ること:

1. GUI で操作しても、利用者が書いたコメント・書式・未対応の構文を壊さない
2. コードが書きかけで誤っていても、図が消えない
3. 元に戻す操作は、コードの編集と GUI の操作で 1 本の履歴になる

## 2. 決めたこと

| # | 内容 | 決定 | 選ばなかった案 |
|---|---|---|---|
| 1 | 正とするデータ | **Mermaid の本文**。図は本文から毎回作る | 中間モデルを正とし、本文を丸ごと作り直す（コメントと未対応の構文が消える） |
| 2 | 本文の解析 | **Mermaid 13 の公開の解析器**（`@mermaid-js/diagram-flowchart/language`） | 独自の解析器（文法の追従を自分で続けることになる） |
| 3 | GUI の操作の反映 | **本文の該当箇所だけを書き換える** | 本文の全体を生成する |
| 4 | ノードの位置 | **最初の版では保存しない。常に自動で配置する** | 本文に座標を書く。Mermaid 13 に `A@{ x: 400, y: 300 }` の構文があるが、標準の配置では無視される（4 章）。必要になってから足せる |
| 5 | 動かす場所 | **ブラウザだけ。サーバなし。GitHub Pages で公開** | デスクトップアプリ・VS Code 拡張（中心の部分は使い回せるので、後から選べる） |

## 3. Gemini の案からの変更点

React・React Flow・dagre・CodeMirror 6・層の分割は、そのまま採用する。変えるのは次の 4 点。

| Gemini の案 | この提案 | 理由 |
|---|---|---|
| 中間モデルを唯一の正とする | 本文を正とする | 同案が挙げた「コメントが消える」問題が、仕組みとして起きなくなる |
| Mermaid の解析器は非公開で不安定なので自作する | 公開の解析器を使う | 2026-12-16 公開の v13 で前提が変わった（4 章） |
| `source: 'code' \| 'gui'` の目印か、待ち時間で無限ループを防ぐ | 目印は不要 | 更新が「本文 → 図」の一方向だけなので、ループがない |
| `zundo` で元に戻す | CodeMirror の履歴を使う | GUI の操作も本文の編集になるので、履歴が 1 本で済む |

## 4. 実際に確かめたこと

2026-12-20 に、Node.js 24 の試作で確かめた。試作のコードは残していない。

| 確かめたこと | 結果 |
|---|---|
| 解析結果に、本文中の位置が付くか | 付く。ノード・ラベル・矢印・サブグラフ・`style`・`click` のそれぞれに開始と終了の位置がある。先頭に設定（front matter）があってもずれない |
| ラベルの範囲だけを置き換えられるか | できた。変わったのは 1 行だけで、コメント・`style`・`classDef`・`click` は残った |
| 書きかけの本文を解析できるか | できる。誤りのある行を除いたノードと、誤りの位置・理由が返る |
| 速さ | 1000 ノード・1000 本の矢印で、1 回 約 12 ms |
| TypeScript 7 で React Flow 13 と dagre 3 の型検査が通るか | 通る |
| 層の依存の違反を検出できるか | Biome と dependency-cruiser の両方で検出できた |
| ノードの位置を固定する構文が効くか | 解析はできる。描画では、標準の配置・`dagre`・`swimlane` のどれも無視し、警告 `LAYOUT_PIN_IGNORED` を出した。別に導入する elk は確かめていない |

確かめていないこと: ブラウザでの表示と操作感、矢印の削除やつなぎ替えでの書き換え、日本語入力中の動き。

## 5. 技術スタック

版は 2026-12-20 時点の最新。

| 役割 | 採用 | 理由 |
|---|---|---|
| 言語・ビルド | TypeScript 7 / Vite 8 | 標準的な構成 |
| 画面 | React 19 | React Flow を使うため |
| 図の操作 | React Flow 13（`@xyflow/react`） | 選択・接続・拡大縮小がそろっている |
| 自動配置 | dagre 3（`@dagrejs/dagre`） | 導入が簡単で MIT ライセンス。サブグラフで力不足なら elkjs に替える |
| コードの編集 | CodeMirror 6 | 変更を「位置と文字列」で扱うので、3 章の方式とそのまま合う。Monaco より軽い |
| 解析・書き出し | Mermaid 13（**版を固定**） | 解析に加え、SVG の書き出しも本物の Mermaid で行う |
| 画面の状態 | Zustand 5 | 選択中の要素と、直近の正しい図だけを持つ |
| 検査・整形 | Biome 2 | typescript-eslint は TypeScript 6.1 以降に未対応のため、ESLint は使わない |
| テスト | Vitest 5 / fast-check 5 / Playwright 1 | 単体 / 性質 / ブラウザ |
| 手順の実行 | just | `just all` を手元と CI の共通の入口にする（参考リポジトリと同じ） |

使うものはすべて無料で、MIT か Apache-2.0。

## 6. アーキテクチャ

### 6.1 データの流れ

```mermaid
flowchart LR
    T["本文<br>（CodeMirror が持つ）"] -->|解析| G["図のモデル<br>（本文中の位置つき）"]
    G -->|自動配置| C["図の画面<br>（React Flow）"]
    C -->|GUI の操作| P["編集の計画"]
    G --> P
    P -->|"書き換える位置と文字列"| T
    K["キー入力"] --> T
```

本文を変える入口は CodeMirror だけである。図の画面は、本文を変えずに自分の表示だけを変えることをしない。

### 6.2 層

```mermaid
flowchart TD
    UI["ui<br>React の画面"] --> APP["application<br>編集の流れ・差し替え口の定義"]
    APP --> DOM["domain<br>図のモデル・編集の計画"]
    AD["adapters<br>Mermaid・dagre"] --> APP
    AD --> DOM
    MAIN["main<br>組み立て"] --> UI
    MAIN --> AD
```

| 層 | 責任 | 使ってよい外部ライブラリ |
|---|---|---|
| `src/domain` | 図のモデル、操作から書き換え箇所を求める計算 | なし |
| `src/application` | 解析・配置の差し替え口、編集の流れ | なし |
| `src/adapters` | Mermaid の解析結果を図のモデルに変換、dagre での配置 | Mermaid・dagre |
| `src/ui` | コードの編集欄、図の画面 | React・React Flow・CodeMirror・Zustand |
| `src/main.tsx` | 部品の組み立て | すべて |

矢印と逆向きの依存は、CI で失敗させる。Mermaid の型は `adapters` の外に出さない。

### 6.3 中心になる型

```ts
// domain
type Range = { start: number; end: number };
type TextEdit = { range: Range; insert: string };

type GraphOperation =
  | { kind: 'renameLabel'; nodeId: string; label: string }
  | { kind: 'changeShape'; nodeId: string; shape: NodeShape }
  | { kind: 'addNode'; label: string; shape: NodeShape }
  | { kind: 'connect'; from: string; to: string }
  | { kind: 'deleteEdge'; edgeId: string }
  | { kind: 'deleteNode'; nodeId: string };

type EditPlan =
  | { ok: true; edits: TextEdit[] }
  | { ok: false; reason: string };

function planEdit(source: string, graph: FlowGraph, op: GraphOperation): EditPlan;

// application（差し替え口）
interface DiagramParser { parse(source: string): ParseOutcome }
interface LayoutEngine { layout(graph: FlowGraph, sizes: NodeSizes): NodePositions }
```

`planEdit` は画面も Mermaid も使わない関数なので、TDD の中心にできる。

### 6.4 決まりごと

- 本文に誤りがある間は、直近の正しい図を薄く表示し、GUI の操作を止める。誤りの箇所には波線を出す。
- 安全に書き換えられない操作は、理由を出して断る。推測で書き換えない。
- 日本語入力の変換中は、解析も確定もしない。

## 7. テストの方針

1 つの受入条件につき、失敗するテストを先に書き、通してから整理する。

| 接頭辞 | 対象 | 道具 |
|---|---|---|
| `UT-` | `domain`・`application` | Vitest |
| `IT-` | `adapters` と本物の Mermaid・dagre | Vitest |
| `ST-` | ブラウザでの操作 | Playwright |
| `SA-` | 層の依存 | Biome |

`planEdit` は、例によるテストに加えて、自動で作った多数の図で次の性質を確かめる。

1. 書き換えた本文を解析すると、操作を図のモデルに適用した結果と一致する
2. 書き換えた範囲の外は、1 文字も変わらない
3. 元に戻すと、最初の本文と完全に一致する

## 8. 進め方とイシュー案

参考リポジトリと同じく、親 Issue（`epic`）の下に「1 Issue = 1 つの検証可能な変更」で並べる。ブランチは `feat/…`、PR には `Closes #番号` を書き、`just all` を通してからマージする。

**親 Issue: [Epic] フローチャートをコードと GUI の両方から編集できる**

| 順 | Issue | 受入条件 |
|---:|---|---|
| 1 | 開発の土台を作る | `just all` が手元と CI で通る / `domain` から `ui` を参照すると失敗する |
| 2 | 本文を図のモデルに変換する | 四角・角丸・ひし形と `-->` を、位置つきで読める / 誤りの位置と理由が返る / 未対応の構文があっても失敗しない |
| 3 | 図を自動で配置して表示する | 本文を変えると図が変わる / `TD` と `LR` で向きが変わる / 誤りの間は直近の図が残る |
| 4 | 図からラベルを変える | ラベル以外が 1 文字も変わらない / 記号や引用符を含むラベルも正しく書ける / 変換中の Enter で確定しない |
| 5 | 図からノードを足し、つなぐ | 既存の ID と重ならない / 足した行の字下げが周りとそろう |
| 6 | 図から矢印とノードを消す | `A --> B --> C` や `A & B --> C` の一部だけを消せる / 消したノードを指す `style`・`class`・`click` も消える / 扱えない形は理由を出して断る |
| 7 | 元に戻す・やり直す | コードの編集と GUI の操作を、行った順に戻せる |
| 8 | 保存と書き出し | `.mmd` を開いて保存すると、触っていない本文が改行コードも含めて一致する / SVG を書き出せる |

2 と 6 が難所である。4 まで進むと、双方向の編集が一通り動く。

その後の候補: 矢印のつなぎ替え、PNG の書き出し、サブグラフの編集、位置の保存（保存するなら独自のコメントではなく `@{ x, y }` を使う）、状態遷移図、シーケンス図。シーケンス図は自由に配置する図ではないので、別の画面として設計し直す。

要求仕様（USDM）の YAML とトレーサビリティの自動生成は、最初は入れない。受入条件とテスト名を Issue 番号で結べば足りる規模だからである。進捗の自動集計も、Issue が増えてから検討する。

## 9. リスクと対策

| リスク | 対策 |
|---|---|
| Mermaid 13 は公開から 4 日で、解析器の README に「版ごとに API が変わりうる」とある | 版を固定する。使う範囲を `adapters` に閉じ込め、`IT-` のテストで更新時の変化を検出する |
| 図の画面の見た目は、本物の Mermaid と完全には一致しない | 本物の Mermaid で描く確認用の表示を、書き出しと一緒に用意する |
| ノードを足すと、自動配置で全体が動く | 最初の版では受け入れる。使ってみて困るなら、位置の保存を検討する |
