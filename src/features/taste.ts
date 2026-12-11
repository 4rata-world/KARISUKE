// 好みの記録: /playlist watch で指定したチャンネルに貼られたSpotifyの曲から、その人の好みを覚える
import { Events, type Client } from 'discord.js';
import { getSetting } from '../config.js';
import { extractTrackUris, getArtistInfo, getTrack, isLinked } from '../spotify-api.js';
import { addShared, getProfile, save } from '../taste-store.js';
import { errMessage } from '../utils.js';

export function register(client: Client): void {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || message.webhookId || !message.inGuild()) return;
    if (!message.content.includes('spotify')) return;

    const cfg = getSetting(message.guildId, 'playlist');
    if (!cfg || !cfg.channelIds.includes(message.channelId)) return;
    if (!isLinked()) return;

    const profile = getProfile(message.guildId, message.author.id);
    if (profile.optOut) return;

    const uris = (await extractTrackUris(message.content)).slice(0, 5);
    let changed = false;

    for (const uri of uris) {
      if (profile.tracks.includes(uri)) continue;
      try {
        const track = await getTrack(uri.split(':')[2] ?? '');
        const main = track.artists[0];
        if (!main) continue;
        const artist = await getArtistInfo(main.id);

        const entry = (profile.artists[main.id] ??= {
          name: artist.name,
          weight: 0,
          genres: artist.genres,
          manual: false,
        });
        entry.weight += 1;
        if (artist.genres.length > 0) entry.genres = artist.genres;

        profile.tracks.unshift(uri);
        if (profile.tracks.length > 300) profile.tracks.length = 300;
        addShared(message.guildId, {
          uri,
          name: track.name,
          artists: track.artists.map((a) => a.name),
          artistIds: track.artists.map((a) => a.id),
          genres: artist.genres,
          by: message.author.id,
          image: track.image,
        });
        changed = true;
      } catch (err) {
        console.error('好みの記録に失敗:', errMessage(err));
      }
    }
    if (changed) save();
  });
}
