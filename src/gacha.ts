// 好みガチャ: その人の好みから、曲を1曲選ぶ
import {
  genreWeights, getProfile, save, sharedTracks, today,
  type SharedTrack, type TasteArtist, type TasteProfile,
} from './taste-store.js';
import {
  fetchArtistFresh, getAlbumTracks, getArtistAlbums, searchSpotifyArtists, searchTrackInfos,
  type SpotifyTrackInfo,
} from './spotify-api.js';
import { errMessage } from './utils.js';

export const DAILY_PULLS = 10;  // 1日に引ける回数
export const MIN_ARTISTS = 3;   // 好みを推測するのに必要なアーティストの人数

export type PullOutcome =
  | { kind: 'ok'; track: SpotifyTrackInfo; reason: string; sharedBy: string | null; remaining: number }
  | { kind: 'optOut' }
  | { kind: 'notEnough'; have: number }
  | { kind: 'limit' }
  | { kind: 'nothing'; noGenres: boolean };

interface Candidate {
  track: SpotifyTrackInfo;
  reason: string;
  sharedBy: string | null;
}

type Source = 'artist' | 'genreArtist' | 'genreTrack' | 'appears' | 'others';

const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

function weightedPick<T>(items: [T, number][]): T {
  const total = items.reduce((sum, [, w]) => sum + w, 0);
  let r = Math.random() * total;
  for (const [item, w] of items) {
    r -= w;
    if (r <= 0) return item;
  }
  return items[items.length - 1][0];
}

const isKnown = (track: SpotifyTrackInfo, known: Set<string>): boolean =>
  track.artists.some((a) => known.has(a.id));

// アーティストの作品から、ランダムに1曲（accept で曲を絞れる）
async function randomTrackOf(
  artistId: string,
  groups = 'album,single',
  accept: (t: SpotifyTrackInfo) => boolean = () => true
): Promise<SpotifyTrackInfo | null> {
  const first = await getArtistAlbums(artistId, 10, 0, groups);
  if (first.total === 0) return null;
  const offset = first.total > 10 ? Math.floor(Math.random() * first.total) : 0;
  const page = offset === 0 ? first : await getArtistAlbums(artistId, 10, offset, groups);
  if (page.items.length === 0) return null;

  const album = pick(page.items);
  const tracks = (await getAlbumTracks(album.id, album.image)).filter(accept);
  return tracks.length > 0 ? pick(tracks) : null;
}

// 好きなアーティストの、別の曲（known:True のときだけ）
async function fromArtist(profile: TasteProfile): Promise<Candidate | null> {
  const entries = Object.entries(profile.artists);
  if (entries.length === 0) return null;
  const [id, artist] = weightedPick<[string, TasteArtist]>(
    entries.map((e): [[string, TasteArtist], number] => [e, Math.max(e[1].weight, 1)])
  );
  const track = await randomTrackOf(id);
  return track ? { track, reason: `「${artist.name}」の別の曲`, sharedBy: null } : null;
}

// 好きなジャンルのアーティストを探して、その人の曲
async function fromGenreArtist(profile: TasteProfile, includeKnown: boolean): Promise<Candidate | null> {
  const genres = genreWeights(profile);
  if (genres.length === 0) return null;
  const genre = weightedPick<string>(genres);

  const known = new Set(Object.keys(profile.artists));
  const artists = (
    await searchSpotifyArtists(`genre:"${genre.replace(/"/g, ' ')}"`, 10, Math.floor(Math.random() * 120))
  ).filter((a) => includeKnown || !known.has(a.id));
  if (artists.length === 0) return null;

  const track = await randomTrackOf(pick(artists).id, 'album,single', (t) => includeKnown || !isKnown(t, known));
  return track ? { track, reason: `「${genre}」が好きなあなたに`, sharedBy: null } : null;
}

// 好きなジャンルの曲を、そのまま検索
async function fromGenreTrack(profile: TasteProfile, includeKnown: boolean): Promise<Candidate | null> {
  const genres = genreWeights(profile);
  if (genres.length === 0) return null;
  const genre = weightedPick<string>(genres);

  const known = new Set(Object.keys(profile.artists));
  const results = (
    await searchTrackInfos(`genre:"${genre.replace(/"/g, ' ')}"`, 10, Math.floor(Math.random() * 150))
  ).filter((t) => includeKnown || !isKnown(t, known));
  if (results.length === 0) return null;
  return { track: pick(results), reason: `「${genre}」が好きなあなたに`, sharedBy: null };
}

// 好きなアーティストが参加している作品（コラボ・コンピレーションなど）にいる、ほかのアーティスト
// ジャンルの情報がなくても使える
async function fromAppears(profile: TasteProfile): Promise<Candidate | null> {
  const entries = Object.entries(profile.artists);
  if (entries.length === 0) return null;
  const known = new Set(Object.keys(profile.artists));
  const [id, artist] = weightedPick<[string, TasteArtist]>(
    entries.map((e): [[string, TasteArtist], number] => [e, Math.max(e[1].weight, 1)])
  );
  const track = await randomTrackOf(id, 'appears_on', (t) => !isKnown(t, known));
  return track ? { track, reason: `「${artist.name}」が参加している作品から`, sharedBy: null } : null;
}

// ほかの人が共有した曲のうち、好みが重なるもの
function fromOthers(
  guildId: string,
  userId: string,
  profile: TasteProfile,
  includeKnown: boolean
): Candidate | null {
  const myArtists = new Set(Object.keys(profile.artists));
  const myGenres = new Set(genreWeights(profile).map(([g]) => g));
  const scored: [SharedTrack, number][] = [];

  for (const t of sharedTracks(guildId)) {
    if (t.by === userId) continue;
    if (profile.seen.includes(t.uri) || profile.tracks.includes(t.uri)) continue;
    const knownArtist = t.artistIds.some((id) => myArtists.has(id));
    if (knownArtist && !includeKnown) continue; // 知っているアーティストの曲は除く
    const genreScore = t.genres.filter((g) => myGenres.has(g)).length;
    // ジャンルがまだ分からない人は、ジャンルでは絞らない
    const score = (knownArtist ? 2 : 0) + (myGenres.size === 0 ? 1 : genreScore);
    if (score > 0) scored.push([t, score]);
  }
  if (scored.length === 0) return null;

  const t = weightedPick(scored);
  const id = t.uri.split(':')[2] ?? '';
  return {
    track: {
      id,
      uri: t.uri,
      name: t.name,
      artists: t.artists.map((name, i) => ({ id: t.artistIds[i] ?? '', name })),
      image: t.image,
      url: `https://open.spotify.com/track/${id}`,
    },
    reason: '',
    sharedBy: t.by,
  };
}

// ジャンルが空のアーティストは、Spotifyから取り直してみる（1回あたり最大6人、1日1回まで）
async function refreshGenres(profile: TasteProfile): Promise<void> {
  const date = today();
  let tried = 0;
  for (const [id, artist] of Object.entries(profile.artists)) {
    if (artist.genres.length > 0 || artist.checked === date) continue;
    if (tried++ >= 6) break;
    try {
      const info = await fetchArtistFresh(id);
      if (info.genres.length > 0) artist.genres = info.genres;
      artist.checked = date;
    } catch (err) {
      console.error('ジャンルの取得に失敗:', errMessage(err));
      break;
    }
  }
  if (tried > 0) save();
}

// includeKnown が false（初期値）のときは、すでに好きなアーティスト（共有した人・自分で挙げた人）を除く
export async function pullTrack(
  guildId: string,
  userId: string,
  includeKnown = false
): Promise<PullOutcome> {
  const profile = getProfile(guildId, userId);
  if (profile.optOut) return { kind: 'optOut' };

  const have = Object.keys(profile.artists).length;
  if (have < MIN_ARTISTS) return { kind: 'notEnough', have };

  const date = today();
  if (profile.pulls.date !== date) profile.pulls = { date, count: 0 };
  if (profile.pulls.count >= DAILY_PULLS) return { kind: 'limit' };

  await refreshGenres(profile);
  const noGenres = genreWeights(profile).length === 0;
  const known = new Set(Object.keys(profile.artists));
  const weights: [Source, number][] = includeKnown
    ? [['artist', 25], ['genreArtist', 25], ['genreTrack', 10], ['appears', 15], ['others', 25]]
    : [['genreArtist', 35], ['genreTrack', 10], ['appears', 25], ['others', 30]];

  let lastError: unknown = null;
  const misses: Record<string, number> = {};
  for (let attempt = 0; attempt < 8; attempt++) {
    const source = weightedPick<Source>(weights);

    let found: Candidate | null = null;
    try {
      if (source === 'artist') found = await fromArtist(profile);
      else if (source === 'genreArtist') found = await fromGenreArtist(profile, includeKnown);
      else if (source === 'genreTrack') found = await fromGenreTrack(profile, includeKnown);
      else if (source === 'appears') found = await fromAppears(profile);
      else found = fromOthers(guildId, userId, profile, includeKnown);
    } catch (err) {
      lastError = err;
      misses[`${source}:error`] = (misses[`${source}:error`] ?? 0) + 1;
    }
    if (!found) {
      misses[source] = (misses[source] ?? 0) + 1;
      continue;
    }

    // すでに共有した曲・前に出た曲・（初期設定では）知っているアーティストの曲は、出さない
    const uri = found.track.uri;
    if (
      profile.seen.includes(uri) ||
      profile.tracks.includes(uri) ||
      (!includeKnown && isKnown(found.track, known))
    ) {
      misses[`${source}:skipped`] = (misses[`${source}:skipped`] ?? 0) + 1;
      continue;
    }

    profile.seen.unshift(uri);
    if (profile.seen.length > 300) profile.seen.length = 300;
    profile.pulls.count += 1;
    save();
    return {
      kind: 'ok',
      track: found.track,
      reason: found.reason,
      sharedBy: found.sharedBy,
      remaining: DAILY_PULLS - profile.pulls.count,
    };
  }

  console.warn('ガチャで曲が見つかりませんでした:', { noGenres, artists: have, misses });
  if (lastError) throw lastError;
  return { kind: 'nothing', noGenres };
}
