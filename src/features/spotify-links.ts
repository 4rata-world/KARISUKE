// Discordで共有されたSpotify・YouTubeの曲リンクを、設定したプレイリストに自動で追加する
import { Events, type Client } from 'discord.js';
import { getSetting } from '../config.js';
import { addNewTracks, extractTrackUris, isLinked } from '../spotify-api.js';
import { extractYouTubeIds, findSpotifyTrack, getVideoInfo } from '../youtube.js';
import { notifyOwner } from '../owner.js';
import { errMessage } from '../utils.js';

// YouTubeの動画ID → Spotifyの曲URI（同じ動画を何度も調べないため）
const resolved = new Map<string, string>();

const percent = (n: number): number => Math.round(n * 100);

export function register(client: Client): void {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || message.webhookId || !message.inGuild()) return;
    const text = message.content;
    if (!/spotify|youtu/i.test(text)) return;

    const cfg = getSetting(message.guildId, 'playlist');
    if (!cfg || !cfg.channelIds.includes(message.channelId)) return;
    if (!isLinked()) return;

    const where = [
      `サーバー: ${message.guild.name}`,
      `チャンネル: #${message.channel.name}`,
      `メッセージ: ${message.url}`,
    ];
    const uris = await extractTrackUris(text);

    // YouTubeのリンクは、タイトルからSpotifyの曲を探す（失敗したら持ち主にDMで知らせる）
    for (const id of extractYouTubeIds(text)) {
      try {
        let uri = resolved.get(id);
        if (!uri) {
          const info = await getVideoInfo(id);
          const { match, best } = await findSpotifyTrack(info.title, info.channel);
          if (!match) {
            const lines = [
              '⚠️ YouTubeの曲をSpotifyで見つけられませんでした',
              `動画: ${info.title}（${info.channel}）`,
              `リンク: https://youtu.be/${id}`,
              ...where,
            ];
            if (best) {
              lines.push(
                `いちばん近かった候補: ${best.name} / ${best.artist}（曲名${percent(best.nameScore)}%・アーティスト${percent(best.artistScore)}%）`
              );
            }
            await notifyOwner(client, lines.join('\n'), `yt:${id}`);
            continue;
          }
          uri = match.uri;
          resolved.set(id, uri);
          if (resolved.size > 500) {
            const oldest = resolved.keys().next().value;
            if (oldest !== undefined) resolved.delete(oldest);
          }
        }
        uris.push(uri);
      } catch (err) {
        console.error('YouTubeリンクの処理に失敗:', errMessage(err));
        await notifyOwner(
          client,
          [
            '⚠️ YouTubeリンクの処理に失敗しました',
            `リンク: https://youtu.be/${id}`,
            ...where,
            `エラー: ${errMessage(err)}`,
          ].join('\n'),
          `yt:${id}:${errMessage(err)}`
        );
      }
    }

    if (uris.length === 0) return;

    try {
      // 追加できても、リアクションは付けない
      await addNewTracks(cfg.playlistId, [...new Set(uris)]);
    } catch (err) {
      console.error('Spotifyプレイリストへの追加に失敗:', errMessage(err));
      // 失敗したときは、Botの持ち主にDMで知らせる
      await notifyOwner(
        client,
        ['⚠️ Spotifyプレイリストへの追加に失敗しました', ...where, `エラー: ${errMessage(err)}`].join('\n'),
        errMessage(err)
      );
    }
  });
}
