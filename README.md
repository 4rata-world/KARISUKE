# Karisuke

Discordサーバー内のチャンネルをつないで、メッセージを各チャンネルの言語に自動で翻訳して届けるBotです。サーバー運営の機能と、音楽まわりの機能（新譜通知・Spotifyプレイリストの自動まとめ）も入っています。TypeScriptで書かれています。

- 翻訳には DeepL を使います
- 転送はWebhookで行うので、名前とアイコンは送った人のままです
- つながるのは、同じサーバーの中のチャンネルだけです

## できること

### 翻訳チャット

- 登録したチャンネルのメッセージを、他のチャンネルの言語に翻訳して転送
- 元のメッセージを編集・削除すると、転送先も連動
- 返信の引用つき（引用も翻訳されます）
- スラング辞書（DeepLの用語集）で、決まった訳し方を登録
- 転送の一時停止・再開、全チャンネルへの翻訳つきお知らせ
- 翻訳の上限に達したら、原文のまま転送して小さく注意書きを添える

### 音楽

- 好きなアーティストの新譜を、チャンネルにお知らせ（iTunes API）
- Discordに貼られたSpotifyの曲リンクを、Spotifyのプレイリストに自動で追加

### サーバー運営

- 埋め込みメッセージの送信、アンケート
- ボタンでロールを付け外しするパネル
- 押すとロールが付く認証ボタン、Webページで認証するボタン
- ようこそ・退出メッセージと自動ロール
- モデレーション（一括削除・タイムアウト・キック・BAN）と、操作ログ
- カウントゲーム（1, 2, 3...と順番に数字を書く遊び）

## コマンド

### 翻訳チャット

| コマンド | できること | 必要な権限 |
|---|---|---|
| `/global-join` | このチャンネルをつなぐ（言語を選ぶ） | チャンネルの管理 |
| `/global-leave` | このチャンネルの接続を解除 | チャンネルの管理 |
| `/global-language` | このチャンネルの言語を変える | チャンネルの管理 |
| `/global-list` | つながっているチャンネルの一覧 | なし |
| `/global-pause` | 転送の一時停止・再開 | チャンネルの管理 |
| `/global-announce` | 全チャンネルに翻訳つきでお知らせ | サーバーの管理 |
| `/global-slang` | 決まった訳し方の登録・削除・一覧 | サーバーの管理 |
| `/global-ban` | 転送しないユーザーの管理 | メンバーをBAN |
| `/global-stats` | 翻訳の使用量 | Botの持ち主 |

### 音楽

| コマンド | できること | 必要な権限 |
|---|---|---|
| `/release` | 新譜通知の設定（`add` `import` `remove` `list` `channel` `check`） | サーバーの管理 |
| `/playlist` | Spotifyプレイリストの自動まとめ（`set` `watch` `import` `status` `off`） | サーバーの管理 |
| `/spotify` | Spotifyの連携（`link` `code` `status`） | Botの持ち主 |

### サーバー運営

| コマンド | できること | 必要な権限 |
|---|---|---|
| `/embed` | 埋め込みメッセージを送る | メッセージの管理 |
| `/poll` | リアクションで投票するアンケートを作る | なし |
| `/rolepanel` | ロールパネルを作る | ロールの管理 |
| `/verify` | 認証ボタンを作る | ロールの管理 |
| `/webverify` | Web認証のボタンを作る | ロールの管理 |
| `/welcome` | ようこそメッセージの設定 | サーバーの管理 |
| `/mod` | 一括削除・タイムアウト・キック・BAN | サブコマンドごとに必要（下記） |
| `/modlog` | ログを送るチャンネルの設定 | サーバーの管理 |
| `/counting` | カウントゲームの設定 | サーバーの管理 |
| `/help` | 使い方の一覧 | なし |

`/mod` の権限: `purge` はメッセージの管理、`timeout` `untimeout` はメンバーをタイムアウト、`kick` はメンバーをキック、`ban` `unban` はメンバーをBAN。実行する人とBotの両方に必要です。

## 対応言語

日本語 / 英語 / 韓国語 / 中国語（簡体字）/ スペイン語 / フランス語 / ドイツ語 / ポルトガル語 / ロシア語 / イタリア語 / インドネシア語 / トルコ語 / アラビア語

スラング辞書は、インドネシア語・トルコ語・アラビア語には使えません。

## セットアップ

### 1. Discordでアプリを作る

1. [Discord Developer Portal](https://discord.com/developers/applications) で New Application
2. **Bot** タブで Token を取得
3. 同じ **Bot** タブで、次の2つをオンにする
   - Message Content Intent
   - Server Members Intent
4. **General Information** の Application ID を控える

### 2. 必要なキー

| 名前 | 中身 | 必要なとき |
|---|---|---|
| `DISCORD_TOKEN` | Botのトークン | 必須 |
| `CLIENT_ID` | Application ID | 必須 |
| `DEEPL_API_KEY` | DeepL APIのキー（無料で取れます） | 必須 |
| `SPOTIFY_CLIENT_ID` | SpotifyアプリのClient ID | `/playlist` を使うとき |
| `SPOTIFY_CLIENT_SECRET` | SpotifyアプリのClient secret | `/playlist` を使うとき |
| `SPOTIFY_REDIRECT_URI` | Spotifyに登録したRedirect URI（省略すると `https://example.com/callback`） | 変えたいとき |
| `ITUNES_COUNTRY` | 新譜を探す国（省略すると `JP`） | 変えたいとき |
| `VERIFY_URL` / `SIGN_SECRET` | Web認証ページのURLと署名用の秘密の文字列 | `/webverify` を使うとき |

`.env` に次の形で書きます。`=` の前後に空白や引用符は付けません。`.env.example` をコピーして使えます。

```
DISCORD_TOKEN=
CLIENT_ID=
DEEPL_API_KEY=
```

**`.env` にトークンを書いたまま、GitHubに公開しないでください。** 公開リポジトリに載せたら、すぐに Token を Reset してください。ホスティング先に環境変数の欄があれば、そちらを使うのが安全です。

### 3. 起動する

```
npm install
npm start
```

起動すると、スラッシュコマンドは自動で登録されます（反映まで少し時間がかかることがあります）。

### 4. サーバーに招待する

招待リンクの `CLIENT_ID` の部分を自分のIDに変えて使います。

```
https://discord.com/oauth2/authorize?client_id=CLIENT_ID&permissions=1100317060166&scope=bot%20applications.commands
```

この権限の中身は、メッセージの表示・送信・埋め込みリンク・ファイルの添付・履歴の読み取り・リアクションの追加、ロールの管理、Webhookの管理、メッセージの管理、メンバーのキック・BAN・タイムアウトです。`/mod` を使わないなら、`permissions=805391360` でも翻訳チャットと運営の基本機能は動きます（リアクションを使う機能と `/embed` の画像添付は動きません）。

ロールを配る機能を使うには、サーバー設定の「ロール」で、Botのロールを、配りたいロールより上に動かしてください。管理者など強い権限を持つロールは、安全のため配れません。

## 使い方

### 翻訳チャット

1. つなぎたいチャンネルごとに `/global-join` を実行して、言語を選ぶ
2. 登録したチャンネルのどこかで話す
3. 他のチャンネルに、そのチャンネルの言語で届く

### 新譜通知

1. `/release channel` で、お知らせを送るチャンネルを決める
2. アーティストを追加する
   - `/release add` に名前を入れる。カンマ区切りで、一度に20人まで追加できる（例: `YOASOBI, Ado, Eve`）。名前を入力すると候補が出るので、選ぶと同名の別人を避けられる
   - `/release import` で、`/playlist set` で設定したSpotifyプレイリストのアーティストをまとめて追加する（曲数が多い順に、初期値は30人。`limit` で最大100人まで）
3. 3時間おきに iTunes API を確認して、新しい作品があれば送る（`/release check` で今すぐ確認できます）

追加した時点ですでにある作品は通知されません。`/release import` は、名前がiTunesのアーティスト名と完全に一致する人だけを登録します（別人の登録を避けるため）。一致しなかった人は「見つからなかった」と表示されるので、`/release add` で選んで追加してください。リリース予定の作品も、公開された時点で通知されます。

### Spotifyプレイリストの自動まとめ

最初の連携だけ、Botの持ち主が行います。

1. [Spotify for Developers](https://developer.spotify.com/dashboard) でアプリを作り、Redirect URI に `https://example.com/callback` を登録する
2. `SPOTIFY_CLIENT_ID` と `SPOTIFY_CLIENT_SECRET` を環境変数に入れて、Botを再起動する
3. `/spotify link` を実行し、表示されたURLを開いてSpotifyで許可する
4. 開けないページ（example.com）に移動したら、アドレスバーの `code=` のうしろ（`&` の手前まで）をコピーして、`/spotify code` に貼る

連携できたら、サーバーごとに設定します。

1. `/playlist set` で、まとめ先のプレイリストのURLを指定する
2. `/playlist watch` で、リンクを拾うチャンネルを指定する（もう一度実行すると解除）

あとは、そのチャンネルにSpotifyの曲リンク（`open.spotify.com/track/...` や `spotify.link/...`）が貼られると、プレイリストに追加されます。追加できた曲には ✅、すでに入っていた曲には 🔁、失敗したときは ⚠️ のリアクションが付きます。アルバムやプレイリストのリンクは対象外です。

**過去のリンクをまとめて追加するには:** `/playlist import` を実行します。そのチャンネルの直近5000件のメッセージをさかのぼって、見つかった曲を古い順にプレイリストへ追加します（`channel` を指定すると別のチャンネルも対象にできます）。すでにプレイリストにある曲は重複して入りません。履歴が多いと数分かかります。

注意:

- 2026年2月のSpotifyの変更で、開発モードのアプリは、アプリを作った人のPremium契約が必要です。
- プレイリストは、連携したアカウントが作ったものを使ってください。

## bot-hosting.net で動かす場合

- ファイルは zip を展開したものをそのままアップロードします（`node_modules` は不要）
- Startup タブの起動ファイル（Bot JS file など）は、初期値の **`index.js`** のままで動きます（`start.js` でも同じです）
- `index.js` が、展開したフォルダの直下に置かれているか確認します（フォルダの中に入れてしまうと「index.jsが見つかりません」になります）
- Node.js は18以上を選びます
- 環境変数は、`.env` かサーバーの環境変数に入れます

## 開発用のコマンド

| コマンド | 内容 |
|---|---|
| `npm start` | TypeScriptのまま起動（`index.js` 経由で tsx を使う） |
| `npm run typecheck` | 型のチェックだけ行う |
| `npm run build` | `dist/` にJavaScriptを出力 |
| `npm run start:dist` | ビルド済みの `dist/` から起動 |
| `npm run deploy` | スラッシュコマンドを手動で登録（普通は不要） |

## ファイル構成

```
index.js                起動用ファイル（TypeScriptをそのまま動かす）
start.js                index.js と同じ（別名）
src/
├── index.ts            Bot本体（転送・編集・削除の連動）
├── registry.ts         チャンネル登録とBANのデータ
├── glossary.ts         スラング辞書（DeepLの用語集）
├── config.ts           サーバーごとの設定
├── counting-store.ts   カウント機能のデータ
├── translator.ts       DeepLの翻訳クライアント
├── itunes.ts           iTunes API（新譜の検索）
├── spotify-api.ts      Spotify API（連携・プレイリストへの追加）
├── owner.ts            Botの持ち主かどうかの判定
├── types.ts            コマンドの型
├── loader.ts           commands/ と features/ の読み込み
├── utils.ts            エラー文の取り出し、環境変数の読み込み
├── deploy-commands.ts  コマンドの手動登録（普通は不要）
├── commands/           スラッシュコマンド（1コマンド1ファイル）
└── features/           コマンド以外の自動処理
    ├── releases.ts       新譜の定期チェック
    ├── spotify-links.ts  Spotifyリンクの自動追加
    ├── roles.ts          ロールパネル・認証ボタンの処理
    ├── welcome.ts        ようこそ・退出メッセージ
    ├── logs.ts           操作ログ
    └── counting.ts       カウントゲーム
data/                   自動で作られる保存先（登録データ）
```

## 運用のメモ

- 登録データは `data/` に保存されます。ホスティング先でファイルが消える環境だと、再デプロイのたびに `/global-join` などのやり直しになります。永続する保存領域（Volume）があれば、`data/` に割り当ててください
- GitHubから同期し直すときは、`data/` を消さない方式（Merge）にしてください
- `data/spotify.json` にはSpotifyの連携情報が入っています。`data/` はGitHubに載せないでください（`.gitignore` に入っています）
- 翻訳の量は DeepL の無料枠（月50万文字）が上限です。`/global-stats` で確認できます
- 元のメッセージのIDは、Botの再起動で忘れます。再起動前のメッセージは、編集・削除しても転送先は変わりません
- 新譜の確認は、起動の1分後と、そのあと3時間おきに行います。通知済みの作品は保存されるので、再起動しても二重には通知されません

## 注意

- 転送するメッセージの本文は、翻訳のために DeepL に送られます
- Botが付けられるのは、Botのロールより下のロールだけです
