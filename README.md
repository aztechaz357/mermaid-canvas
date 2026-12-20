# mermaid-canvas

Mermaid の図を、コードと GUI の両方から編集できるエディタです。最初はフローチャートに対応します。

**開発中です。** 今は、コードを変えると図が変わり、図からもノードの追加・接続・削除と、ラベルの変更（ノードと矢印）、ノードの移動ができます。見えている配置のまま、SVG と PNG に書き出せます。`.mmd` ファイルを開いて上書き保存でき、書きかけの本文は再読み込みしても残ります。本物の Mermaid で描いた見え方も確かめられます。進み具合は [Issue](https://github.com/aztechaz357/mermaid-canvas/issues) を見てください。

## 特徴（予定）

- Mermaid の本文を正とし、GUI の操作は本文の該当箇所だけを書き換えます。コメントや `style` は消えません
- ブラウザだけで動きます

## 文書

- [設計書](docs/design/architecture-design.md)
- [用語集](GLOSSARY.md)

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
| `just all` | 整形・静的解析、型検査、テスト、ビルド、ブラウザのテスト（CI と同じ。Chrome が必要） |
| `just fix` | 整形と、自動で直せる指摘の修正 |
| `just dev` | 開発用サーバ（`just` がなければ `npm run dev`） |

## 進め方

1 Issue = 1 つの検証可能な変更とし、失敗するテストを先に書きます。ブランチは `feat/…`、PR には `Closes #番号` を書きます。
