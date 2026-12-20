# 拡張機能の公開のしかた

[English](release.md) | **日本語**

VS Code の拡張機能を、Marketplace に公開する手順。公開はリポジトリの持ち主が行う。

## 版の番号

- `extension/package.json` に `major.minor.patch` の形で書く。0.x の間は、機能を足したら minor、直しただけなら patch を上げる。
- 一度公開した版は差し替えられない。間違いを直すだけのときも、番号を上げる。
- 変更点は `extension/CHANGELOG.md` と `CHANGELOG.ja.md` の両方に書く。今の版の変更点がなければ、検査が失敗する。

## はじめて公開する前に 1 度だけ

1. ライセンスを決め、`extension/LICENSE` とリポジトリのいちばん上に置く。
2. Microsoft のアカウントで [Marketplace の管理画面](https://marketplace.visualstudio.com/manage)に入り、発行者（publisher）を作る。ID は `extension/package.json` の `publisher` と同じにする。

## 公開するたびに

1. 版の番号を上げ、変更履歴を書いた PR をマージする。
2. `npm run package` で作り、`code --install-extension mermaid-canvas.vsix` で入れて試す。
3. 管理画面から `mermaid-canvas.vsix` をアップロードする。この方法なら、アクセス用の鍵は要らない。
4. Marketplace の確認が終わったら、VS Code から入れて動くことを確かめる。
5. 公開したコミットに、`v` と版の番号を付けたタグを付ける。

画面が変わったときは、`npm run images` で画像を作り直す。
