# mermaid-canvas

Mermaid の図を、コードと GUI の両方から編集できるエディタです。最初はフローチャートに対応します。

**開発中です。まだ使えません。** 進み具合は [Issue](https://github.com/aztechaz357/mermaid-canvas/issues) を見てください。

## 特徴（予定）

- Mermaid の本文を正とし、GUI の操作は本文の該当箇所だけを書き換えます。コメントや `style` は消えません
- ブラウザだけで動きます

## 文書

- [設計書](docs/design/architecture-design.md)
- [用語集](GLOSSARY.md)

## 進め方

1 Issue = 1 つの検証可能な変更とし、失敗するテストを先に書きます。ブランチは `feat/…`、PR には `Closes #番号` を書きます。
