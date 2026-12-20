set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

# 手元と CI の共通の入口。互いに依存しないので、同時に動かす
[parallel]
all: check typecheck test build e2e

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

build:
    npm run build

# 開発用サーバ
dev:
    npm run dev
