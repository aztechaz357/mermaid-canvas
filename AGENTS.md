# AI に作業を任せるときの決まり

このリポジトリで作業する AI は、作業の前にこの文書を読む。人が直すときも同じ。

Canvext for Mermaid は、Mermaid の本文と図を双方向に編集できるエディタ。ブラウザと VS Code で動く。使い方は [README.ja.md](README.ja.md) にある。

## 人の確認を待つこと

次のことは、頼まれるまで行わない。

- **`v1.2.3` の形のタグを push する。** Marketplace と GitHub Releases への公開が始まる。公開済みの版は差し替えられない
- **`main` にマージする。** サイトの更新につながる。main へ直接 push もしない
- Issue の未決事項を自分だけで決めて実装する。先に案とおすすめを出し、選んでもらう
- Issue にない機能を足す。気づいたことは報告する
- 新しいライブラリを追加する、保護ルールや公開設定を変える。理由を示して確認を取る

## 進め方

1. Issue と関連する仕様・設計・テストを読む。「含めないこと」は作らない。1 Issue = 1 つの検証可能な変更とする
2. 最新の `origin/main` から `feat/番号-短い名前` のブランチを切る。Issue がない文書変更は短い名前だけでもよい。マージ済みのブランチは使い回さない。並行作業では git worktree で作業場所も分ける
3. 失敗するテストを先に書き、失敗を確認してから実装する。仕様・実装・テスト・説明を同じ PR で直す
4. 下の検査を通し、変更した操作を画面でも確かめる
5. コミット、push、PR 作成まで進め、人の確認を待つ。マージは Squash で行う

## コードの置き場所

| 場所 | 内容 | 依存してよい層 |
| --- | --- | --- |
| `src/domain` | 図のモデル、編集計画、純粋な計算 | domain のみ。外部ライブラリなし |
| `src/application` | 編集の流れ、解析・配置の差し替え口 | domain, application。外部ライブラリなし |
| `src/adapters` | Mermaid の解析・配置・描画との接続 | domain, application, adapters。画面には依存しない |
| `src/ui` | React、React Flow、CodeMirror の画面 | domain, application, ui。Mermaid や adapters を直接使わない |
| `src/main.tsx` | ブラウザ版の組み立て | 各層 |
| `src/vscode` | VS Code のホストと Webview の組み立て | 各層 |
| `extension/` | 拡張機能の配布設定と説明 | — |

- [アーキテクチャ設計書](docs/design/architecture-design.ja.md) と Biome の依存制約を守る。構造を変えたら設計書も直す
- Mermaid の型は adapters の外に出さない。Mermaid の版は固定し、更新は影響を検証する
- コメントとテスト名は日本語で書く。コメントにはコードから読み取れない理由を書く

## 編集で守ること

- **Mermaid の本文を唯一の正とする。** GUI の操作は必要な範囲の本文だけを書き換え、全文を再生成しない
- コメント、空白、字下げ、LF/CRLF、未対応構文、色の指定、関係の順序を保つ。安全に変更できない場合は理由を示し、本文を変えない
- 古い解析結果の位置で書き換えない。編集前に現在の本文を確認し、編集後の再解析で意図しない変更がないことを検証する
- 構文エラー中は直近の正しい図を残す。日本語入力の変換中は確定しない。元に戻す・やり直す履歴を分断しない
- 対応していない構文を黙って消さない。利用者の図を外部へ送らない
- 図種ごとの仕様を尊重し、共通処理の変更では他の図種への影響も確かめる
- 編集画面、Mermaid で確認、SVG・PNG の書き出しは役割が異なる。表示の変更ではそれぞれへの影響と、明示された色指定の保持を確かめる

## 仕様とテストのつながり

1. `spec/usdm/*.yaml` に仕様を英語（en）と日本語（ja）で書く。既存の分類と番号体系に従い、番号を重複させない
2. 実装の宣言の直前に `// @trace 仕様ID` を付ける。CSS だけの変更も、対応する実装に関連付ける
3. Vitest の describe または Playwright の test の直前に `// @verifies 仕様ID` を付ける。テスト名は既存の UT・IT・SA・ST の番号体系に従う
4. `spec/test-names.en.yaml` に必要なテスト名の英訳を足す
5. `just trace` で文書を作り直し、`just trace-check` で問題 0 件を確かめる。`spec/generated/` は手で直さない

[テスト設計書](docs/design/test-design.ja.md) に従う。正常系だけでなく、拒否時に本文が変わらないこと、編集後の全文と再解析結果、必要に応じて乱数による性質の検査を行う。

## 説明

- 英語版と日本語版があるものは両方を直す。README、extension/README、extension/CHANGELOG、GLOSSARY、docs の見出し・表・箇条書きの構成もそろえる
- 画面の言葉は既存の多言語化の仕組みに従い、日本語と英語を用意する
- 新しい用語は [GLOSSARY.ja.md](GLOSSARY.ja.md) と [GLOSSARY.md](GLOSSARY.md) に足す
- 拡張機能の動きや見た目が変わるときは `extension/package.json` の版を上げ、`extension/CHANGELOG.md` と `extension/CHANGELOG.ja.md` に書く。0.x の間は機能追加なら minor、修正なら patch。文書だけの変更では上げない
- 画面が変わったときは必要な説明画像・GIF を `npm run images` で作り直す。GIF には ffmpeg が要る

## AI のスキルとエージェント

[AgentBricks](https://github.com/aztechaz357/AgentBricks) の仕組みで、スキル（1 つの作業の手順）、エージェント（役割）、窓口（割り振り）を 1 個ずつ積み上げる。

- 足すときは、スキル `new-skill`、`new-agent`、`new-desk` の手順に従う。1 回に足すのは 1 個。進め方は [積み上げの段階](docs/levels.md) にある
- 元は `.github/skills/` と `.github/agents/`。`.claude/skills/`、`.claude/agents/`、[組織図](docs/organization.md) は生成物なので、手で直さない
- 足したり変えたりしたら `python tools/sync.py` を実行し（Python 3.9 以上）、[積み上げの記録](docs/journal.md) に 1 行残す
- 材料は `inbox/` に置く。README 以外は Git に入らない。公開リポジトリなので、スキルに写す例からも個人情報や社外秘を除く
- エージェントとして呼ばれたら、自分の定義に書かれたスキルだけを読む
- スキルの手順とこの文書が食い違うときは、この文書に従う

## 検査

Node.js 24 以上、just、Chrome が必要。最初に `npm ci` を行う。PR の前に次を通す。

| コマンド | 通った状態 |
| --- | --- |
| `just all` | check、typecheck、test、build、e2e、trace-check がすべて成功 |
| `just e2e-vscode` | 実際の VS Code でのテストがすべて成功 |
| `just package` | 拡張機能の配布に影響する変更では VSIX を作れる |

just がない場合は package.json の対応する npm scripts を使う。trace-check は `npm run trace -- --check`。

- 書式は `just fix` で直す。警告は増やさない
- ブラウザ E2E はポート 5199 を使う。競合したら報告し、自分で起動していないプログラムは止めない
- VS Code のテストや画像生成で窓が開いている間は触らない
- テストを通すためにテストを消したり条件をゆるめたりしない
- 見た目が変わるときは `just dev` で、日本語・英語、ブラウザ・VS Code、関係する図種を確認する。必要に応じてテーマ、ズーム、保存、取り消し、画像出力も確認する
- 実行できない検査は理由を記録し、成功したと扱わない。CI の all と vscode の成功を確認してからマージする

## コミットと PR

- 件名は `feat: 〜できるようにする (#番号)` の形で日本語で書く。修正は fix:、文書だけなら docs:。Issue がなければ番号は省く
- PR の本文は日本語で次の見出しに分ける

```markdown
Closes #番号（一部だけなら Refs #番号。Issue がなければ省く）

なぜ直すのかを 1〜2 文で。

## 変わること
## 見てほしい所
## 知っておくこと
## 確認したこと
```

- 「確認したこと」には実際に動かした検査と件数を書く。**確かめていないことも、確かめていないと書く**
- 公開リポジトリなので、個人情報、鍵、手元のフォルダの場所を書かない

公開は [公開のしかた](docs/release.ja.md)、保護と鍵は [main の保護と鍵の管理](docs/branch-protection.ja.md) に従う。
