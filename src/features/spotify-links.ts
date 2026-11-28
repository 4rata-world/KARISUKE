// Discordで共有されたSpotifyの曲リンクを、設定したプレイリストに自動で追加する
import { Events, type Client } from 'discord.js';
import { getSetting } from '../config.js';
import { addNewTracks, extractTrackUris, isLinked } from '../spotify-api.js';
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
      const { added } = await addNewTracks(cfg.playlistId, uris);
      // ✅ 追加した / 🔁 すでに入っていた
      await message.react(added > 0 ? '✅' : '🔁').catch(() => {});
    } catch (err) {
      console.error('Spotifyプレイリストへの追加に失敗:', errMessage(err));
      await message.react('⚠️').catch(() => {});
    }
  });
}
