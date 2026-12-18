import {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting } from '../config.js';
import { buildPool, findEntryKey } from '../akinator-engine.js';
import { featuresFromMusicBrainz, lookupMusicBrainz } from '../akinator-enrich.js';
import { addArtistWithFeatures, featuresFromGenres, getLearned } from '../akinator-store.js';
import { fetchArtistFresh, getPlaylistArtists, isLinked } from '../spotify-api.js';
import { errMessage } from '../utils.js';

const TIME_LIMIT = 12 * 60 * 1000; // Discordの返信は15分で期限切れになるため
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let running = false;

export const data = new SlashCommandBuilder()
  .setName('akinator-import')
  .setDescription('Spotifyプレイリストのアーティストを、アーティストあてに追加します')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addIntegerOption((o) => o
    .setName('limit').setDescription('調べるアーティストの人数（曲数が多い順。初期値: 300）')
    .setMinValue(1).setMaxValue(1000));

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const playlist = getSetting(interaction.guildId, 'playlist');
  if (!playlist) {
    return interaction.reply({ content: '⚠️ 先に `/playlist set` で、プレイリストを設定してください。', flags });
  }
  if (!isLinked()) {
    return interaction.reply({ content: '⚠️ Spotifyがまだ連携されていません。', flags });
  }
  if (running) {
    return interaction.reply({ content: '⚠️ すでに追加の処理中です。終わるまで待ってください。', flags });
  }

  running = true;
  try {
    await interaction.deferReply({ flags });
    const limit = interaction.options.getInteger('limit') ?? 300;

    let artists;
    try {
      artists = await getPlaylistArtists(playlist.playlistId);
    } catch (err) {
      console.error(err);
      return interaction.editReply(`❌ プレイリストを読み込めませんでした。\n${errMessage(err)}`);
    }
    if (artists.length === 0) {
      return interaction.editReply('プレイリストからアーティストを読み取れませんでした。');
    }

    const started = Date.now();
    const top = artists.slice(0, limit);
    const added: string[] = [];
    let already = 0;
    let noInfo = 0;
    let checked = 0;
    let truncated = false;

    for (const artist of top) {
      if (Date.now() - started > TIME_LIMIT) {
        truncated = true;
        break;
      }
      checked += 1;
      if (checked % 10 === 0) {
        await interaction.editReply(`⏳ 調べています… ${checked}/${top.length}人（追加: ${added.length}人）`).catch(() => {});
      }

      // すでに入っているアーティストは、何もしない
      if (findEntryKey(artist.name, buildPool(getLearned())) !== null) {
        already += 1;
        continue;
      }

      const features: Record<string, boolean> = {};
      try {
        // 1. Spotifyのジャンル
        if (artist.id) Object.assign(features, featuresFromGenres((await fetchArtistFresh(artist.id)).genres));
      } catch (err) {
        console.error(`Spotifyのジャンルを取れませんでした (${artist.name}):`, errMessage(err));
      }
      try {
        // 2. MusicBrainz（人かグループか、性別、国、結成の年など）。分かったことは、こちらを優先する
        const mb = await lookupMusicBrainz(artist.name);
        if (mb) Object.assign(features, featuresFromMusicBrainz(mb));
      } catch (err) {
        console.error(`MusicBrainzで調べられませんでした (${artist.name}):`, errMessage(err));
      }
      await sleep(1100); // MusicBrainzは、1秒に1回まで

      if (addArtistWithFeatures(artist.name, features)) added.push(artist.name);
      else noInfo += 1;
    }

    const lines = [
      `✅ プレイリストの ${checked}人を調べました。`,
      `・新しく追加: ${added.length}人${added.length > 0 ? `（${added.slice(0, 15).join('、')}${added.length > 15 ? ' …' : ''}）` : ''}`,
      `・すでに入っていた: ${already}人`,
      `・情報が見つからず、追加できなかった: ${noInfo}人`,
    ];
    if (truncated) lines.push('⚠️ 時間がかかったため、途中までで止めました。もう一度実行すると、続きが追加されます。');
    if (added.length > 0) lines.push('追加した人は、`/akinator` で当てられるようになります。性別や国などの分からない特徴は、遊んで教えてもらううちに増えていきます。');
    return interaction.editReply(lines.join('\n').slice(0, 2000));
  } finally {
    running = false;
  }
}
