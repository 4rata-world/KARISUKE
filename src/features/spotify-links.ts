// Discordで共有されたSpotifyの曲リンクを、設定したプレイリストに自動で追加する
import { Events, type Client } from 'discord.js';
import { getSetting } from '../config.js';
import { addNewTracks, extractTrackUris, isLinked } from '../spotify-api.js';
import { notifyOwner } from '../owner.js';
import { errMessage } from '../utils.js';

export function register(client: Client): void {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || message.webhookId || !message.inGuild()) return;
    if (!message.content.includes('spotify')) return;

    const cfg = getSetting(message.guildId, 'playlist');
    if (!cfg || !cfg.channelIds.includes(message.channelId)) return;
    if (!isLinked()) return;

    const uris = await extractTrackUris(message.content);
    if (uris.length === 0) return;

    try {
      // 追加できても、リアクションは付けない
      await addNewTracks(cfg.playlistId, uris);
    } catch (err) {
      console.error('Spotifyプレイリストへの追加に失敗:', errMessage(err));
      // 失敗したときは、Botの持ち主にDMで知らせる
      await notifyOwner(
        client,
        [
          '⚠️ Spotifyプレイリストへの追加に失敗しました',
          `サーバー: ${message.guild.name}`,
          `チャンネル: #${message.channel.name}`,
          `メッセージ: ${message.url}`,
          `エラー: ${errMessage(err)}`,
        ].join('\n'),
        errMessage(err)
      );
    }
  });
}
