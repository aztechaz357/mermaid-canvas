# main の保護と鍵の管理

[English](branch-protection.md) | **日本語**

`main` を守る設定と、困ったときの戻し方。設定の変更はリポジトリの持ち主が行う。

## 保護の内容

GitHub の[ルールセット](https://github.com/aztechaz357/canvext-for-mermaid/rules/30531966)「main の保護」で守る。持ち主も例外にしない。

| ルール | 内容 |
|---|---|
| PR が必須 | `main` に直接 push できない。必要な承認は 0 件（自分の PR は自分で承認できないため） |
| CI が必須 | GitHub Actions の `all` と `vscode` が成功するまで、マージできない |
| 強制 push の禁止 | `main` の履歴を書き換えられない |
| 削除の禁止 | `main` を消せない |

`.github/workflows/ci.yml` の処理の名前（`all`・`vscode`）を変えるときは、ルールセットの名前も変える。違ったままだと、どの PR もマージできない。

## 鍵の管理

**この保護に鍵は要らない。** 公開も Trusted Publishing で行うので、今は管理する鍵がなく、`.env` も作っていない。

鍵が必要になったときは、次のように置き場所を決める。

```mermaid
flowchart TD
  A[鍵が要りそう] --> B{鍵なしの方法がある?}
  B -->|ある| C[OIDC や gh のログインを使う]
  B -->|ない| D[権限と期限を最小にして作る]
  D --> E{どこで使う?}
  E -->|手元| F[.env に書く]
  E -->|GitHub Actions| G[Actions のシークレットに登録する]
  F --> H[控えをパスワード管理アプリに残す]
  G --> H
  H --> I[期限の前に作り直す]
```

`.env` は `.gitignore` に入っているので、コミットされない。鍵の値は、Issue・PR・チャットにも書かない。

## 鍵の復帰

消した鍵は控えから戻す。漏れたかもしれない鍵は、履歴から消すより先に無効にする。

```mermaid
flowchart TD
  A[鍵の問題に気づく] --> B{漏れたかもしれない?}
  B -->|はい| C[発行元ですぐ無効にする]
  C --> D[使われた形跡を調べる]
  D --> E[新しい鍵を作る]
  B -->|いいえ| F{控えがあり、期限内?}
  F -->|はい| G[控えから .env に戻す]
  F -->|いいえ| H[古い鍵を無効にする]
  H --> E
  E --> I[.env・シークレット・控えを入れ替える]
  G --> J[動くことを確かめる]
  I --> J
```

## main の復帰

保護を止めるのは、PR では直せないときだけにする。

```mermaid
flowchart TD
  A[main で困った] --> B{何が起きた?}
  B -->|直接 push して断られた| C[feature ブランチに移して PR を出す]
  B -->|誤った変更をマージした| D[PR の Revert で取り消しの PR を作る]
  D --> E[CI が通ったらマージする]
  B -->|CI が終わらず、マージできない| F{処理の名前がルールと同じ?}
  F -->|同じ| G[CI を直すか、やり直す]
  F -->|違う| H[ルールセットの名前を直す]
  B -->|PR では直せない| I[ルールセットを Disabled にする]
  I --> J[直す]
  J --> K[すぐ Active に戻す]
  K --> L[効いていることを確かめる]
  B -->|ルールセットが消えた| M[上の表のとおりに作り直す]
  M --> L
```

画面では、リポジトリの **Settings → Rules → Rulesets** で切り替える。コマンドで止めるとき:

```powershell
gh api -X PUT repos/aztechaz357/canvext-for-mermaid/rulesets/30531966 -f enforcement=disabled
```

元に戻すとき:

```powershell
gh api -X PUT repos/aztechaz357/canvext-for-mermaid/rulesets/30531966 -f enforcement=active
```

効いているルールを確かめるとき（4 つ出ればよい）:

```powershell
gh api repos/aztechaz357/canvext-for-mermaid/rules/branches/main --jq '.[].type'
```
