// 過去のメッセージから、Spotifyの曲を共有した人ごとの好みを集める
import type { Guild, Message } from 'discord.js';
import {
  extractTrackUris, getArtistInfo, getTrack, type SpotifyTrackInfo,
} from './spotify-api.js';
import { recordShare } from './taste-record.js';
import { getProfile, save } from './taste-store.js';
import { errMessage } from './utils.js';

const SCAN_LIMIT = 5000;            // チャンネルごとにさかのぼるメッセージの数
const TIME_LIMIT = 12 * 60 * 1000;  // 処理に使う最大時間（Discordの返信は15分で期限切れになるため）

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface ScanResult {
  channels: number;      // 読み込めたチャンネルの数
  messages: number;      // 確認したメッセージの数
  tracks: number;        // 新しく記録した曲の数
  people: number;        // 記録した人の数
  optedOut: number;      // 記録を止めている人の数（除外した）
  failed: number;        // 曲の情報を取れなかった数
  truncated: boolean;    // 時間切れで途中までだったか
}

export async function scanGuild(
  guild: Guild,
  channelIds: string[],
  onProgress: (text: string) => Promise<unknown>
): Promise<ScanResult> {
  const started = Date.now();
  const timeUp = (): boolean => Date.now() - started > TIME_LIMIT;
  const result: ScanResult = {
    channels: 0, messages: 0, tracks: 0, people: 0, optedOut: 0, failed: 0, truncated: false,
  };

  // 1. メッセージから、「誰が」「どの曲を」共有したかを集める（古い順）
  const shares: { userId: string; uri: string }[] = [];
  const seenPairs = new Set<string>();
  for (const id of channelIds) {
    const channel = await guild.channels.fetch(id).catch(() => null);
    if (!channel || !channel.isTextBased()) continue;
    result.channels += 1;

    const messages: Message[] = [];
    let before: string | undefined;
    while (messages.length < SCAN_LIMIT && !timeUp()) {
      const batch = await channel.messages.fetch({
        limit: Math.min(100, SCAN_LIMIT - messages.length),
        before,
      });
      const oldest = batch.last();
      if (!oldest) break;
      messages.push(...batch.values());
      before = oldest.id;
    }
    result.messages += messages.length;
    await onProgress(`⏳ 履歴を読み込み中… ${result.messages}件`).catch(() => {});

    messages.reverse();
    for (const m of messages) {
      if (timeUp()) {
        result.truncated = true;
        break;
      }
      if (m.author.bot || m.webhookId || !m.content.includes('spotify')) continue;
      for (const uri of await extractTrackUris(m.content)) {
        const key = `${m.author.id}|${uri}`;
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);
        shares.push({ userId: m.author.id, uri });
      }
    }
  }

  // 2. 曲とアーティストの情報を取って、記録する
  const trackCache = new Map<string, SpotifyTrackInfo | null>();
  const people = new Set<string>();
  const optedOut = new Set<string>();
  let done = 0;

  for (const share of shares) {
    if (timeUp()) {
      result.truncated = true;
      break;
    }
    done += 1;
    if (done % 100 === 0) {
      save();
      await onProgress(`⏳ 記録中… ${done}/${shares.length}`).catch(() => {});
    }

    const profile = getProfile(guild.id, share.userId);
    if (profile.optOut) {
      optedOut.add(share.userId);
      continue;
    }
    if (profile.tracks.includes(share.uri)) continue; // 記録済み

    let track = trackCache.get(share.uri);
    if (track === undefined) {
      try {
        track = await getTrack(share.uri.split(':')[2] ?? '');
      } catch (err) {
        console.error('曲の情報を取れませんでした:', errMessage(err));
        track = null;
        result.failed += 1;
      }
      trackCache.set(share.uri, track);
      await sleep(100); // Spotifyに優しく
    }
    const main = track?.artists[0];
    if (!track || !main) continue;

    try {
      const artist = await getArtistInfo(main.id);
      if (recordShare(guild.id, share.userId, track, artist)) {
        result.tracks += 1;
        people.add(share.userId);
      }
    } catch (err) {
      console.error('アーティストの情報を取れませんでした:', errMessage(err));
      result.failed += 1;
    }
  }

  save();
  result.people = people.size;
  result.optedOut = optedOut.size;
  return result;
}
