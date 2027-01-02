set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

# 手元と CI の共通の入口。互いに依存しないので、同時に動かす（VS Code のテストは重いので e2e-vscode に分ける）
[parallel]
all: check typecheck test build e2e trace-check

# 整形と静的解析（層の依存を含む）
check:
    npm run check

# 整形と、自動で直せる指摘の修正
fix:
    npm run fix

typecheck:
    npm run typecheck

test:
    npm run test

# ブラウザのテスト（入っている Chrome を使う）
e2e:
    npm run e2e

# 実際の VS Code で、拡張機能のテスト
e2e-vscode:
    npm run e2e:vscode

# VS Code の拡張機能の配布ファイル（canvext-for-mermaid.vsix）
package:
    npm run package

build:
    npm run build

# 要求仕様書・テスト仕様書・トレーサビリティマトリクスを作る
trace:
    npm run trace

# つながりの抜けと、生成した文書が古くないかを調べる
trace-check:
    npm run trace -- --check

# 文書・カバレッジ・ブラウザ版を 1 つのサイトにまとめる（dist-site/index.html）
site:
    npm run site

# 開発用サーバ
dev:
    npm run dev
