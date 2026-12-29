# Suno ダウンローダー

[アプリを開く](https://legendofmatador-ops.github.io/suno-downloader/)

自作曲のリンク（https://suno.com/song/… または https://suno.com/s/…）か曲IDを貼り付けて「取得」を押します。対応するM4Aなら再生と保存ができます。音声は端末で直接読み込みます。ログイン、履歴保存、形式変換はありません。公開サイトなので、利用者の制限はありません。

## 実曲での制限

2026年12月29日の確認では、公開曲「Drop it low」と通常生成曲「Page Not Found」の音声URLは末尾が .m4a でも、取得データに通常のM4Aのファイル識別子がなく、再生を確認できませんでした。この場合は保存ボタンを表示せず、Sunoの曲ページに案内します。HTTP 200 や 206 だけでは再生可能とは判定できません。

## 公開手順

1. Node.js と Cloudflare アカウントを用意し、プロジェクト直下から以下を実行します。初回はブラウザで認証します。workers.dev が未設定なら Cloudflare の Workers & Pages でサブドメインを設定します。

   ```sh
   cd worker
   npx wrangler@4 login
   npx wrangler@4 deploy
   ```

2. 表示された https:// から始まる Worker URL を app.js の WORKER_URL に設定します。GitHub の所有者を変える場合は worker/worker.js の Access-Control-Allow-Origin を Pages のオリジン（パスなし）に変更して再デプロイします。
3. index.html、style.css、app.js をリポジトリ直下に置き、GitHub の Settings → Pages → Deploy from a branch で main と / (root) を選択します。フロントのビルドは不要です。Worker は GitHub への push だけでは更新されません。

Worker は GET の song パラメータを受け、曲情報だけを返します。CORS はブラウザ向けの設定で、非公開化や認証の機能はありません。
