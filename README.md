# Suno ダウンローダー

[アプリを開く](https://legendofmatador-ops.github.io/suno-downloader/)

自作曲をSunoの公式プレイヤーで確認し、公式にダウンロードしたMP3を端末内でM4A（AAC）に変換できます。**曲リンクだけで音声ファイルを保存する機能はありません。** すでにMP3を持っている場合は、曲リンクの入力もSunoへのログインも不要です。

## iPhoneでの使い方

1. 必要なら曲のURL（`https://suno.com/song/…` または `https://suno.com/s/…`）か曲IDを入力し、「プレイヤーを表示」をタップします。再生はプレイヤー内の再生ボタンで開始します。うまく再生できない場合は「曲ページを開く」を使います。
2. [Sunoのライブラリ](https://suno.com/library)を開き、自分の曲の「…」→「ダウンロード」からMP3を保存します。Suno側でのログインと[ダウンロード枠](https://help.suno.com/en/articles/13876865)が必要です。[公式の手順](https://help.suno.com/en/articles/2409921)も参照してください。
3. アプリの「MP3を選んで変換」をタップし、「ファイル」からMP3を選びます。Safariで保存したファイルは[ダウンロードフォルダ](https://support.apple.com/ja-jp/102440)で探せます。変換中は画面を開いたままにします。
4. 変換後に音声を確認し、「M4Aをダウンロード」をタップします。対応機種では「共有・ファイルに保存」から保存先も選べます。ファイル名は元のMP3の名前を基にします。再圧縮を伴うため、元のMP3も保管してください。

## 動作条件と通信

- 変換にはMP3のデコードとAACのエンコードに対応するWebCodecsが必要です。iPhoneでは[Safari 26以降](https://webkit.org/blog/17333/)をお使いください。出力は音声のみのMP4コンテナ（拡張子 .m4a）で、保存前にAACトラックと再生時間を検査します。
- 曲の検索時はリンクまたは曲IDをCloudflare Workerに渡します。Workerは短縮リンクを解決して曲情報を取得し、`view=player` では曲ID、曲名、画像URLを返します。プレイヤーはSuno公式の埋め込みです。アプリはログイン情報を受け取らず、履歴を保存しません。
- 選択したMP3はブラウザのWeb Worker（convert.js）で処理します。変換用コードは同じサイトから読み込みます。MP3や変換結果をサーバーに送信しません。ページを閉じる前に結果を保存してください。
- 公開リンクの配信用データは、URLが .m4a で終わっても、そのまま再生できるM4Aとは限りません。[Sunoの規約](https://suno.com/terms)に従い、ファイルの取得には公式ダウンロードを使います。

## 公開手順

1. Node.jsとCloudflareアカウントを用意し、プロジェクト直下で次を実行します。初回はブラウザで認証します。workers.devが未設定の場合は、CloudflareのWorkers & Pagesでサブドメインを登録します。

   ```sh
   cd worker
   npx wrangler@4 login
   npx wrangler@4 deploy
   ```

2. 表示されたWorkerのURLをapp.jsの `WORKER_URL` に設定します。GitHubの所有者を変える場合はworker/worker.jsの `Access-Control-Allow-Origin` をPagesのオリジン（パスなし）に変更して再デプロイします。CORSは利用者の認証機能ではありません。
3. index.html、style.css、app.js、convert.js、vendor/を含めてGitHubに登録し、Settings → Pages → Deploy from a branchでmainと / (root) を選択します。フロントのビルドは不要です。Cloudflare Workerの更新は別途デプロイします。

## 使用ライブラリ

[Mediabunny 1.66.8](https://www.npmjs.com/package/mediabunny/v/1.66.8) の配布用モジュールを内容を変更せず同梱しています（Copyright © 2026-present, Vanilagy and contributors）。[MPL-2.0](vendor/mediabunny-LICENSE.txt) が適用されます。[同じバージョンのソース一式](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz)の package/src/ にソースコードが含まれます。
