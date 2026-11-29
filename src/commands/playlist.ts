import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  type ChatInputCommandInteraction, type Message,
} from 'discord.js';
import { getSetting, setSetting } from '../config.js';
import {
  addNewTracks, extractTrackUris, forgetPlaylist, getPlaylistInfo, isLinked, parsePlaylistId,
} from '../spotify-api.js';
import { errMessage } from '../utils.js';

export const data = new SlashCommandBuilder()
  .setName('playlist')
  .setDescription('共有されたSpotifyの曲を、プレイリストに自動でまとめます')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s
    .setName('set')
    .setDescription('まとめ先のSpotifyプレイリストを設定')
    .addStringOption((o) => o
      .setName('url').setDescription('プレイリストのURL').setRequired(true)))
  .addSubcommand((s) => s
    .setName('watch')
    .setDescription('リンクを拾うチャンネルを追加・解除（もう一度実行すると解除）')
    .addChannelOption((o) => o
      .setName('channel').setDescription('対象のチャンネル')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setRequired(true)))
  .addSubcommand((s) => s
    .setName('import')
    .setDescription('チャンネルの過去のリンクを、まとめてプレイリストに追加（直近5000件）')
    .addChannelOption((o) => o
      .setName('channel').setDescription('対象のチャンネル（省略するとここ）')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((s) => s.setName('status').setDescription('いまの設定を表示'))
  .addSubcommand((s) => s.setName('off').setDescription('自動追加をやめる'));

const IMPORT_LIMIT = 5000;          // さかのぼるメッセージの最大数
const IMPORT_TIME_LIMIT = 10 * 60 * 1000; // 処理に使う最大時間（Discordの返信は15分で期限切れになるため）
const importing = new Set<string>(); // 実行中のサーバー（二重実行を防ぐ）

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;
  const cfg = getSetting(guildId, 'playlist');

  if (sub === 'set') {
    const playlistId = parsePlaylistId(interaction.options.getString('url', true).trim());
    if (!playlistId) {
      return interaction.reply({
        content: '❌ プレイリストのURLを読み取れませんでした。`https://open.spotify.com/playlist/...` の形で貼ってください。',
        flags,
      });
    }
    if (!isLinked()) {
      return interaction.reply({
        content: '⚠️ Spotifyがまだ連携されていません。Botの持ち主が `/spotify link` で連携してください。',
        flags,
      });
    }

    await interaction.deferReply({ flags });
    let info;
    try {
      info = await getPlaylistInfo(playlistId);
    } catch (err) {
      console.error(err);
      return interaction.editReply(`❌ プレイリストを確認できませんでした。\n${errMessage(err)}`);
    }

    if (cfg) forgetPlaylist(cfg.playlistId);
    forgetPlaylist(playlistId);
    setSetting(guildId, 'playlist', { playlistId, channelIds: cfg?.channelIds ?? [] });

    const lines = [`✅ まとめ先を **${info.name}** に設定しました。`];
    if (info.ownerId !== info.meId) {
      lines.push('⚠️ このプレイリストは、連携しているSpotifyアカウントのものではありません。追加に失敗する場合は、連携アカウントで作ったプレイリストを使ってください。');
    }
    if (!cfg || cfg.channelIds.length === 0) {
      lines.push('次に `/playlist watch` で、リンクを拾うチャンネルを指定してください。');
    }
    return interaction.editReply(lines.join('\n'));
  }

  if (sub === 'watch') {
    if (!cfg) {
      return interaction.reply({ content: '⚠️ 先に `/playlist set` でプレイリストを設定してください。', flags });
    }
    const channel = interaction.options.getChannel('channel', true, [
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement,
    ]);
    const watching = cfg.channelIds.includes(channel.id);
    const channelIds = watching
      ? cfg.channelIds.filter((id) => id !== channel.id)
      : [...cfg.channelIds, channel.id];
    setSetting(guildId, 'playlist', { ...cfg, channelIds });
    return interaction.reply({
      content: watching
        ? `✅ <#${channel.id}> のリンクを拾うのをやめました。`
        : `✅ <#${channel.id}> に貼られたSpotifyの曲を、プレイリストに追加します。`,
      flags,
    });
  }

  if (sub === 'import') {
    if (!cfg) {
      return interaction.reply({ content: '⚠️ 先に `/playlist set` でプレイリストを設定してください。', flags });
    }
    if (!isLinked()) {
      return interaction.reply({ content: '⚠️ Spotifyがまだ連携されていません。', flags });
    }
    if (importing.has(guildId)) {
      return interaction.reply({ content: '⚠️ このサーバーで、すでに取り込み中です。終わるまで待ってください。', flags });
    }

    const channel =
      interaction.options.getChannel('channel', false, [ChannelType.GuildText, ChannelType.GuildAnnouncement]) ??
      interaction.channel;
    const me = interaction.guild.members.me;
    if (!channel || !me || !channel.permissionsFor(me)?.has(['ViewChannel', 'ReadMessageHistory'])) {
      return interaction.reply({
        content: '❌ Botがそのチャンネルの履歴を読めません（チャンネルの表示・メッセージ履歴の読み取りの権限を確認してください）。',
        flags,
      });
    }

    importing.add(guildId);
    try {
      await interaction.deferReply({ flags });
      const started = Date.now();

      // 新しい順に最大5000件さかのぼって集める
      const messages: Message[] = [];
      let before: string | undefined;
      while (messages.length < IMPORT_LIMIT) {
        const batch = await channel.messages.fetch({
          limit: Math.min(100, IMPORT_LIMIT - messages.length),
          before,
        });
        const oldest = batch.last();
        if (!oldest) break;
        messages.push(...batch.values());
        before = oldest.id;
        if (messages.length % 1000 < 100 && messages.length >= 1000) {
          await interaction.editReply(`⏳ 履歴を読み込み中… ${messages.length}件`).catch(() => {});
        }
      }

      // 古い順に並べ直して、曲リンクを取り出す（プレイリストにも古い順で入る）
      messages.reverse();
      const uris: string[] = [];
      const seen = new Set<string>();
      let truncated = false;
      for (const m of messages) {
        if (Date.now() - started > IMPORT_TIME_LIMIT) {
          truncated = true;
          break;
        }
        if (m.author.bot || m.webhookId || !m.content.includes('spotify')) continue;
        for (const uri of await extractTrackUris(m.content)) {
          if (!seen.has(uri)) {
            seen.add(uri);
            uris.push(uri);
          }
        }
      }

      if (uris.length === 0) {
        return interaction.editReply(`${messages.length}件の履歴を確認しましたが、Spotifyの曲リンクは見つかりませんでした。`);
      }

      await interaction.editReply(`⏳ ${uris.length}曲を見つけました。プレイリストに追加中…`).catch(() => {});
      const { added, skipped } = await addNewTracks(cfg.playlistId, uris);

      const lines = [
        `✅ 履歴 ${messages.length}件を確認し、${uris.length}曲を見つけました。`,
        `・追加: ${added}曲`,
        `・すでに入っていた: ${skipped}曲`,
      ];
      if (truncated) lines.push('⚠️ 時間がかかったため、途中までで止めました。もう一度実行すると、続きの分が追加されます。');
      if (messages.length >= IMPORT_LIMIT) lines.push(`ℹ️ さかのぼれるのは直近${IMPORT_LIMIT}件までです。`);
      return interaction.editReply(lines.join('\n'));
    } catch (err) {
      console.error(err);
      return interaction.editReply(`❌ 取り込みに失敗しました。\n${errMessage(err)}`).catch(() => {});
    } finally {
      importing.delete(guildId);
    }
  }

  if (sub === 'status') {
    if (!cfg) return interaction.reply({ content: '自動追加は設定されていません。', flags });
    const lines = [
      `🎵 プレイリスト: https://open.spotify.com/playlist/${cfg.playlistId}`,
      `📍 拾うチャンネル: ${cfg.channelIds.length > 0 ? cfg.channelIds.map((id) => `<#${id}>`).join(' ') : 'なし'}`,
      `🔗 Spotify連携: ${isLinked() ? 'あり' : 'なし'}`,
    ];
    return interaction.reply({ content: lines.join('\n'), flags });
  }

  // off
  if (!cfg) return interaction.reply({ content: '自動追加は設定されていません。', flags });
  forgetPlaylist(cfg.playlistId);
  setSetting(guildId, 'playlist', null);
  return interaction.reply({ content: '✅ 自動追加をやめました。', flags });
}
