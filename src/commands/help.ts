import {
  SlashCommandBuilder, EmbedBuilder, MessageFlags,
  type ChatInputCommandInteraction,
} from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('help')
  .setDescription('このBotの使い方とコマンド一覧を表示します');

// DM（サーバー外）でも使える
export const allowDM = true;

export async function execute(interaction: ChatInputCommandInteraction) {
  const embed = new EmbedBuilder()
    .setTitle('📍📕Karisuke の使い方')
    .setColor(0x5865f2)
    .setDescription('チャンネルをつないで、メッセージを各チャンネルの言語に翻訳して届けるBotです。')
    .addFields(
      {
        name: 'グローバルチャット',
        value: [
          '`/global-join` このチャンネルをつなぐ（言語を選ぶ）',
          '`/global-leave` つなぐのをやめる',
          '`/global-language` このチャンネルの言語を変える',
          '`/global-list` つながっているチャンネルの一覧',
          '`/global-pause` 転送を一時停止・再開',
        ].join('\n'),
      },
      {
        name: '管理',
        value: [
          '`/global-announce` 全チャンネルにお知らせを送る',
          '`/global-ban` 転送しないユーザーの管理',
          '`/global-slang` 決まった訳し方の登録',
          '`/global-stats` 翻訳の使用量（管理者用）',
        ].join('\n'),
      },
      {
        name: 'モデレーション',
        value: [
          '`/mod purge` メッセージをまとめて削除',
          '`/mod timeout` `/mod untimeout` タイムアウト',
          '`/mod kick` `/mod ban` `/mod unban`',
          '`/guard` 荒らし対策。参加して間もない人の画像・ファイル・リンクを消して対応（`enable` `disable` `status` `action` `hours` `trustedrole` `links` `domain`）',
          '`/secretguard` トークンやパスワードのような文字列が貼られたら、すぐに消す（`enable` `disable` `status`）',
          '`/sticky` いつも、チャンネルのいちばん下に出る、固定メッセージ（埋め込み）（`set` `remove` `list`）',
          '`/honeypot` 書き込むとすぐにBANされるチャンネル（`add` `remove` `list`）',
          '`/invitelock` 管理者以外の、招待リンクの作成権限をまとめてオフ・オン（`lock` `unlock` `status`）',
          '`/servertag` 特定のサーバーのタグを表示している人を通知・キック（`add` `remove` `list` `mode` `scan`）',
          '`/modlog` ログの送り先を設定（削除・編集・参加退出・管理操作）',
        ].join('\n'),
      },
      {
        name: '音楽',
        value: [
          '`/release` 好きなアーティストの新譜をお知らせ（`add` `import` `remove` `list` `channel` `check`）',
          '`/playlist` 共有されたSpotify・YouTubeの曲をプレイリストに自動でまとめる（`set` `watch` `import` `status` `off`）',
          '`/akinator-import` Spotifyプレイリストのアーティストを、アーティストあてに追加',
          '`/akinator` 思い浮かべた好きなアーティストを、質問で当てる（質問は自分だけに見える）',
          '`/gacha` あなたの好みに合いそうな曲を1曲出す',
          '`/taste` ガチャのための好みの設定（`add` `list` `remove` `scan` `forget` `resume`）',
          '`/spotify` Spotifyの連携（Botの持ち主のみ）',
        ].join('\n'),
      },
      {
        name: '便利機能',
        value: [
          '`/poll` アンケートを作る',
          '`/embed` 埋め込みメッセージを送る',
          '`/rolepanel` ボタンでロールを付け外しするパネル',
          '`/verify` 押すとロールが付く認証ボタン（アカウント作成日の条件も付けられる）',
          '`/webverify` ウェブで人間チェックをする認証',
          '`/welcome` ようこそメッセージの設定',
        ].join('\n'),
      },
      {
        name: 'ゲーム',
        value: [
          '`/shiritori` しりとり（`start` `stop` `status`）',
          '`/counting` カウントゲームの設定',
        ].join('\n'),
      }
    )
    .setFooter({ text: '管理系のコマンドは、必要な権限がある人だけが使えます。' });

  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}
