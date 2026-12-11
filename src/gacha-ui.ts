// ガチャの結果を、Discordのメッセージの形にする
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';
import { getSetting } from './config.js';
import { DAILY_PULLS, MIN_ARTISTS, pullTrack } from './gacha.js';
import { isLinked } from './spotify-api.js';

export type GachaReply =
  | { ok: true; payload: { embeds: EmbedBuilder[]; components: ActionRowBuilder<ButtonBuilder>[] } }
  | { ok: false; content: string };

export async function gachaReply(
  guildId: string,
  userId: string,
  includeKnown = false
): Promise<GachaReply> {
  const outcome = await pullTrack(guildId, userId, includeKnown);

  switch (outcome.kind) {
    case 'optOut':
      return { ok: false, content: '記録を止めているため、ガチャは使えません。`/taste resume` で再開できます。' };
    case 'notEnough':
      return {
        ok: false,
        content: `好みのデータが足りません（いま${outcome.have}人）。このサーバーでSpotifyの曲を共有するか、\`/taste add\` で好きなアーティストを${MIN_ARTISTS}人以上教えてください。`,
      };
    case 'limit':
      return { ok: false, content: `今日のガチャは、もう${DAILY_PULLS}回引きました。また明日！` };
    case 'nothing':
      return {
        ok: false,
        content: outcome.noGenres
          ? 'ちょうどいい曲が見つかりませんでした。好きなアーティストのジャンルがまだ取れていないようです。もう一度引くか、`known:True` を付けて引いてみてください。'
          : 'ちょうどいい曲が見つかりませんでした。もう一度引いてみてください。',
      };
  }

  const { track, reason, sharedBy, remaining } = outcome;
  const names = track.artists.map((a) => a.name).join('、');
  const why = sharedBy ? `<@${sharedBy}> さんが共有した曲` : reason;

  const embed = new EmbedBuilder()
    .setColor(0x1db954)
    .setTitle(`🎰 ${track.name}`.slice(0, 256))
    .setURL(track.url)
    .setDescription(`${names}\n${why}`)
    .setFooter({ text: `今日はあと${remaining}回` });
  if (track.image) embed.setThumbnail(track.image);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`gacha:again:${includeKnown ? 'k' : 'n'}`).setLabel('もう一回').setStyle(ButtonStyle.Primary)
  );
  // プレイリストが設定されているサーバーでは、ボタンで追加できる
  if (getSetting(guildId, 'playlist') && isLinked()) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`gacha:add:${track.id}`)
        .setLabel('プレイリストに入れる')
        .setStyle(ButtonStyle.Secondary)
    );
  }
  return { ok: true, payload: { embeds: [embed], components: [row] } };
}
