import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting, setSetting } from '../config.js';
import { forgetPlaylist, getPlaylistInfo, isLinked, parsePlaylistId } from '../spotify-api.js';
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
  .addSubcommand((s) => s.setName('status').setDescription('いまの設定を表示'))
  .addSubcommand((s) => s.setName('off').setDescription('自動追加をやめる'));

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
