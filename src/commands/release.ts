import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  type AutocompleteInteraction, type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting, setSetting, type ReleaseConfig } from '../config.js';
import { searchArtists, getArtist, getAlbums, type ItunesArtist } from '../itunes.js';
import { checkReleases } from '../features/releases.js';
import { errMessage } from '../utils.js';

export const data = new SlashCommandBuilder()
  .setName('release')
  .setDescription('好きなアーティストの新譜を通知します')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s
    .setName('add')
    .setDescription('通知するアーティストを追加')
    .addStringOption((o) => o
      .setName('artist').setDescription('アーティスト名（入力すると候補が出ます）')
      .setRequired(true).setAutocomplete(true)))
  .addSubcommand((s) => s
    .setName('remove')
    .setDescription('通知するアーティストから外す')
    .addStringOption((o) => o
      .setName('artist').setDescription('外すアーティスト')
      .setRequired(true).setAutocomplete(true)))
  .addSubcommand((s) => s.setName('list').setDescription('登録しているアーティストの一覧'))
  .addSubcommand((s) => s
    .setName('channel')
    .setDescription('新譜を送るチャンネルを設定')
    .addChannelOption((o) => o
      .setName('channel').setDescription('送り先のチャンネル')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setRequired(true)))
  .addSubcommand((s) => s.setName('check').setDescription('今すぐ新譜を確認する'));

const emptyConfig = (): ReleaseConfig => ({ channelId: null, artists: [], seen: [] });

export async function autocomplete(interaction: AutocompleteInteraction) {
  const sub = interaction.options.getSubcommand();
  const query = interaction.options.getFocused().trim();

  if (sub === 'add') {
    if (query.length === 0) return interaction.respond([]);
    const artists = await searchArtists(query, 10).catch(() => [] as ItunesArtist[]);
    return interaction.respond(
      artists.map((a) => ({
        name: `${a.artistName}${a.primaryGenreName ? ` (${a.primaryGenreName})` : ''}`.slice(0, 100),
        value: String(a.artistId),
      }))
    );
  }

  if (sub === 'remove') {
    const cfg = interaction.guildId ? getSetting(interaction.guildId, 'release') : null;
    const q = query.toLowerCase();
    const matched = (cfg?.artists ?? []).filter((a) => a.name.toLowerCase().includes(q)).slice(0, 25);
    return interaction.respond(matched.map((a) => ({ name: a.name.slice(0, 100), value: a.id })));
  }
}

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;
  const cfg = getSetting(guildId, 'release') ?? emptyConfig();

  if (sub === 'add') {
    await interaction.deferReply({ flags });
    const input = interaction.options.getString('artist', true).trim();

    let artist: ItunesArtist | null;
    try {
      // 入力補完で選ぶとアーティストIDが入る。文字を直接打った場合は検索の1件目を使う
      artist = /^\d+$/.test(input) ? await getArtist(input) : ((await searchArtists(input, 1))[0] ?? null);
    } catch (err) {
      console.error(err);
      return interaction.editReply('❌ iTunesに接続できませんでした。少し待ってからもう一度試してください。');
    }
    if (!artist) return interaction.editReply('❌ アーティストが見つかりませんでした。');

    const id = String(artist.artistId);
    if (cfg.artists.some((a) => a.id === id)) {
      return interaction.editReply(`⚠️ **${artist.artistName}** はすでに登録されています。`);
    }

    // いまある作品は通知しない（これから出る新譜だけ通知する）
    try {
      for (const album of await getAlbums(id)) cfg.seen.push(String(album.collectionId));
    } catch (err) {
      console.error('既存の作品の取得に失敗:', errMessage(err));
    }
    cfg.artists.push({ id, name: artist.artistName });
    setSetting(guildId, 'release', cfg);

    const lines = [`✅ **${artist.artistName}** を登録しました。これから出る新譜を通知します。`];
    if (!cfg.channelId) lines.push('⚠️ 送り先が未設定です。`/release channel` で設定してください。');
    return interaction.editReply(lines.join('\n'));
  }

  if (sub === 'remove') {
    const key = interaction.options.getString('artist', true).trim();
    const target = cfg.artists.find((a) => a.id === key || a.name === key);
    if (!target) {
      return interaction.reply({ content: '⚠️ そのアーティストは登録されていません。', flags });
    }
    cfg.artists = cfg.artists.filter((a) => a.id !== target.id);
    setSetting(guildId, 'release', cfg);
    return interaction.reply({ content: `✅ **${target.name}** を外しました。`, flags });
  }

  if (sub === 'list') {
    const lines = [
      `📍 送り先: ${cfg.channelId ? `<#${cfg.channelId}>` : '未設定'}`,
      cfg.artists.length > 0
        ? cfg.artists.map((a) => `・${a.name}`).join('\n')
        : '登録しているアーティストはいません。`/release add` で追加できます。',
    ];
    return interaction.reply({ content: lines.join('\n').slice(0, 2000), flags });
  }

  if (sub === 'channel') {
    const channel = interaction.options.getChannel('channel', true, [
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement,
    ]);
    const me = interaction.guild.members.me;
    if (!me || !channel.permissionsFor(me)?.has(['ViewChannel', 'SendMessages', 'EmbedLinks'])) {
      return interaction.reply({
        content: '❌ Botがそのチャンネルに送信できません（表示・メッセージ送信・埋め込みリンクの権限を確認してください）。',
        flags,
      });
    }
    cfg.channelId = channel.id;
    setSetting(guildId, 'release', cfg);
    return interaction.reply({ content: `✅ 新譜の送り先を <#${channel.id}> にしました。`, flags });
  }

  // check
  await interaction.deferReply({ flags });
  const sent = await checkReleases(interaction.client, guildId);
  return interaction.editReply(
    sent > 0 ? `✅ ${sent}件の新譜を通知しました。` : '新しい作品はありませんでした。'
  );
}
