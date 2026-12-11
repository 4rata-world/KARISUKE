import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  type AutocompleteInteraction, type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting } from '../config.js';
import { genreWeights, getProfile, forgetUser, save } from '../taste-store.js';
import { isLinked, searchSpotifyArtists } from '../spotify-api.js';
import { scanGuild } from '../taste-scan.js';
import { similarity } from '../similarity.js';
import { errMessage } from '../utils.js';

const MAX_AT_ONCE = 10;
const MANUAL_WEIGHT = 3;
const SEPARATORS = /[,、，\n]+/;

export const data = new SlashCommandBuilder()
  .setName('taste')
  .setDescription('/gacha のための、好みの設定')
  .addSubcommand((s) => s
    .setName('add')
    .setDescription('好きなアーティストを教える（カンマ区切りで複数）')
    .addStringOption((o) => o
      .setName('artists').setDescription('例: YOASOBI, Ado, Eve').setRequired(true)))
  .addSubcommand((s) => s.setName('list').setDescription('いまの好みのデータを見る'))
  .addSubcommand((s) => s
    .setName('remove')
    .setDescription('好きなアーティストから外す')
    .addStringOption((o) => o
      .setName('artist').setDescription('外すアーティスト').setRequired(true).setAutocomplete(true)))
  .addSubcommand((s) => s
    .setName('scan')
    .setDescription('過去のメッセージから、みんなの好みを集める（サーバーの管理が必要）')
    .addChannelOption((o) => o
      .setName('channel').setDescription('対象のチャンネル（省略すると、/playlist watch のチャンネル）')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((s) => s.setName('forget').setDescription('自分のデータをすべて削除して、記録を止める'))
  .addSubcommand((s) => s.setName('resume').setDescription('記録を再開する'));

export async function autocomplete(interaction: AutocompleteInteraction) {
  if (!interaction.guildId) return interaction.respond([]);
  const q = interaction.options.getFocused().trim().toLowerCase();
  const profile = getProfile(interaction.guildId, interaction.user.id);
  const matched = Object.entries(profile.artists)
    .filter(([, a]) => a.name.toLowerCase().includes(q))
    .slice(0, 25);
  return interaction.respond(matched.map(([id, a]) => ({ name: a.name.slice(0, 100), value: id })));
}

const names = (list: string[]): string => list.join('、');
const scanning = new Set<string>(); // 読み込み中のサーバー（二重実行を防ぐ）

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;
  const userId = interaction.user.id;
  const profile = getProfile(guildId, userId);

  if (sub === 'scan') {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({ content: '⚠️ このコマンドには「サーバーの管理」の権限が必要です。', flags });
    }
    if (!isLinked()) {
      return interaction.reply({ content: '⚠️ Spotifyがまだ連携されていません。', flags });
    }
    const picked = interaction.options.getChannel('channel', false, [
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement,
    ]);
    const ids = picked ? [picked.id] : (getSetting(guildId, 'playlist')?.channelIds ?? []);
    if (ids.length === 0) {
      return interaction.reply({
        content: '⚠️ 対象のチャンネルがありません。`/playlist watch` で指定するか、`channel` を選んでください。',
        flags,
      });
    }
    if (scanning.has(guildId)) {
      return interaction.reply({ content: '⚠️ すでに読み込み中です。終わるまで待ってください。', flags });
    }

    scanning.add(guildId);
    try {
      await interaction.deferReply({ flags });
      const r = await scanGuild(interaction.guild, ids, (text) => interaction.editReply(text));
      const lines = [
        `✅ ${r.channels}チャンネルの履歴 ${r.messages}件を確認しました。`,
        `・新しく記録した曲: ${r.tracks}曲（${r.people}人ぶん）`,
      ];
      if (r.optedOut > 0) lines.push(`・記録を止めている人は除きました: ${r.optedOut}人`);
      if (r.failed > 0) lines.push(`・曲の情報を取れなかった: ${r.failed}件`);
      if (r.truncated) lines.push('⚠️ 時間がかかったため、途中までで止めました。もう一度実行すると、続きが記録されます（記録した曲は重ねて数えません）。');
      return interaction.editReply(lines.join('\n'));
    } catch (err) {
      console.error(err);
      return interaction.editReply(`❌ 読み込みに失敗しました。\n${errMessage(err)}`).catch(() => {});
    } finally {
      scanning.delete(guildId);
    }
  }

  if (sub === 'resume') {
    profile.optOut = false;
    save();
    return interaction.reply({ content: '✅ 記録を再開しました。', flags });
  }

  if (sub === 'forget') {
    forgetUser(guildId, userId);
    return interaction.reply({
      content: '✅ あなたの好みのデータをすべて削除して、記録を止めました。再開するには `/taste resume` を実行してください。',
      flags,
    });
  }

  if (sub === 'list') {
    const artists = Object.values(profile.artists).sort((a, b) => b.weight - a.weight);
    if (artists.length === 0) {
      return interaction.reply({
        content: 'まだデータがありません。`/taste add` で好きなアーティストを教えるか、このサーバーでSpotifyの曲を共有してください。',
        flags,
      });
    }
    const genres = genreWeights(profile).slice(0, 8).map(([g]) => g);
    return interaction.reply({
      content: [
        `🎧 **あなたの好みのデータ**${profile.optOut ? '（記録は止めています）' : ''}`,
        `・アーティスト（${artists.length}人）: ${names(artists.slice(0, 15).map((a) => a.name))}${artists.length > 15 ? ' …' : ''}`,
        `・ジャンル: ${genres.length > 0 ? names(genres) : 'まだ分かりません'}`,
        `・共有した曲: ${profile.tracks.length}曲`,
        '',
        '`/taste remove` で外す、`/taste forget` で全部削除できます。',
      ].join('\n').slice(0, 2000),
      flags,
    });
  }

  if (sub === 'remove') {
    const key = interaction.options.getString('artist', true).trim();
    const id = Object.keys(profile.artists).find(
      (i) => i === key || profile.artists[i].name.toLowerCase() === key.toLowerCase()
    );
    if (!id) return interaction.reply({ content: '⚠️ そのアーティストは登録されていません。', flags });
    const name = profile.artists[id].name;
    delete profile.artists[id];
    save();
    return interaction.reply({ content: `✅ **${name}** を外しました。`, flags });
  }

  // add
  if (profile.optOut) {
    return interaction.reply({ content: '⚠️ 記録を止めています。先に `/taste resume` を実行してください。', flags });
  }
  if (!isLinked()) {
    return interaction.reply({ content: '⚠️ Spotifyがまだ連携されていません。Botの持ち主が `/spotify link` で連携してください。', flags });
  }
  const queries: string[] = [
    ...new Set<string>(
      interaction.options.getString('artists', true).split(SEPARATORS).map((s) => s.trim()).filter(Boolean)
    ),
  ];
  if (queries.length === 0) {
    return interaction.reply({ content: '⚠️ アーティスト名を入力してください。', flags });
  }
  if (queries.length > MAX_AT_ONCE) {
    return interaction.reply({
      content: `⚠️ 一度に追加できるのは${MAX_AT_ONCE}人までです（${queries.length}人入力されています）。`,
      flags,
    });
  }

  await interaction.deferReply({ flags });
  const added: string[] = [];
  const notFound: string[] = [];
  const failed: string[] = [];
  for (const query of queries) {
    try {
      // 名前がよく似ている人だけを選ぶ（別人を登録しないため）
      const results = await searchSpotifyArtists(query, 5);
      const best = results
        .map((a) => ({ a, score: similarity(query, a.name) }))
        .sort((x, y) => y.score - x.score)[0];
      if (!best || best.score < 0.7) {
        notFound.push(query);
        continue;
      }
      const { a } = best;
      const existing = profile.artists[a.id];
      profile.artists[a.id] = {
        name: a.name,
        weight: Math.max(existing?.weight ?? 0, MANUAL_WEIGHT),
        genres: a.genres.length > 0 ? a.genres : (existing?.genres ?? []),
        manual: true,
      };
      added.push(a.name);
    } catch (err) {
      console.error(`アーティストの検索に失敗 (${query}):`, errMessage(err));
      failed.push(query);
    }
  }
  save();

  const total = Object.keys(profile.artists).length;
  const lines: string[] = [];
  if (added.length > 0) lines.push(`✅ 追加: ${names(added)}`);
  if (notFound.length > 0) lines.push(`❓ 見つからなかった: ${names(notFound)}（綴りを変えて試してください）`);
  if (failed.length > 0) lines.push(`❌ 失敗: ${names(failed)}（あとでもう一度）`);
  lines.push(`いまの好みのアーティストは ${total}人です。${total >= 3 ? '`/gacha` を引けます！' : 'あと' + (3 - total) + '人で `/gacha` を引けます。'}`);
  return interaction.editReply(lines.join('\n').slice(0, 2000));
}
