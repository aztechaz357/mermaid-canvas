# 拡張機能の公開のしかた

[English](release.md) | **日本語**

VS Code の拡張機能を、Marketplace に公開する手順。公開はリポジトリの持ち主が行う。

## 版の番号

- `extension/package.json` に `major.minor.patch` の形で書く。0.x の間は、機能を足したら minor、直しただけなら patch を上げる。
- 一度公開した版は差し替えられない。間違いを直すだけのときも、番号を上げる。
- 変更点は `extension/CHANGELOG.md` と `CHANGELOG.ja.md` の両方に書く。今の版の変更点がなければ、検査が失敗する。

## はじめて公開する前に 1 度だけ

1. Microsoft のアカウントで [Marketplace の管理画面](https://marketplace.visualstudio.com/manage)に入り、発行者（publisher）を作る。ID は `extension/package.json` の `publisher` と同じにする。
2. 発行者の **Trusted Publishing** を開き、下の値で登録する。このリポジトリの GitHub Actions が、アクセス用の鍵なしで公開できるようになる。

| 欄 | 値 |
|---|---|
| Policy name | 好きな名前（`canvext-for-mermaid` など） |
| Repository owner | `aztechaz357` |
| Repository | `canvext-for-mermaid` |
| Workflow | `release.yml` |
| Environment | 空のまま |

## 公開するたびに

1. 版の番号を上げ、変更履歴を書いた PR をマージする。
2. `npm run package` で作り、`code --install-extension canvext-for-mermaid.vsix` で入れて試す。
3. main のコミットに、`v` と版の番号を付けたタグを付けて push する。**これで公開される。**

```powershell
git tag v0.2.0 origin/main
```

```powershell
git push origin v0.2.0
```

4. [GitHub Actions の Release](https://github.com/aztechaz357/canvext-for-mermaid/actions/workflows/release.yml) が、テストを通してから Marketplace に公開し、GitHub Releases にも残す。
5. Marketplace の確認が終わったら、VS Code から入れて動くことを確かめる。

画面が変わったときは、`npm run images` で画像と使い方の GIF を作り直す。GIF には [ffmpeg](https://ffmpeg.org/) が要る。VS Code が実際に開いて動くので、終わるまでマウスとキーボードに触らない。

## 途中で止まったとき

- タグと版の番号が違う、変更履歴にその版がない、main にないコミット、テストの失敗のどれかなら、何も公開されない。PR で直し、新しいコミットにタグを付け直す。
- 公開の処理だけが失敗したときは、登録を直し、GitHub Actions で失敗した処理をやり直す。公開済みの版は飛ばす。
- GitHub Actions を使わずに公開するときは、管理画面から `canvext-for-mermaid.vsix` をアップロードする。
