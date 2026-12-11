// YouTubeのリンクから曲を割り出して、Spotifyで探す
// 動画のタイトルとチャンネル名（YouTubeのoEmbed。キー不要）から、アーティスト名と曲名を推測する
import { searchTracks } from './spotify-api.js';

// ---------- リンクの読み取り ----------

const YT_RE =
  /(?:youtu\.be\/|(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?(?:[^\s&#]*&)*?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/g;

// メッセージ中のYouTube動画のID（最大5件）
export function extractYouTubeIds(text: string): string[] {
  const ids = new Set<string>();
  for (const m of text.matchAll(YT_RE)) ids.add(m[1]);
  return [...ids].slice(0, 5);
}

export interface VideoInfo {
  title: string;
  channel: string;
}

export async function getVideoInfo(id: string): Promise<VideoInfo> {
  const params = new URLSearchParams({ url: `https://www.youtube.com/watch?v=${id}`, format: 'json' });
  const res = await fetch(`https://www.youtube.com/oembed?${params}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`YouTubeから動画の情報を取得できませんでした (${res.status})。非公開・埋め込み禁止の動画かもしれません`);
  }
  const data = (await res.json()) as { title?: string; author_name?: string };
  if (!data.title) throw new Error('YouTubeの動画のタイトルを読み取れませんでした');
  return { title: data.title, channel: data.author_name ?? '' };
}

// ---------- タイトルの整理 ----------

const NOISE_WORDS =
  /official|music\s*video|\bm\/?v\b|lyric|audio|visuali[sz]er|\bhd\b|\b4k\b|\b1080p\b|full\s*(song|ver|version|video)|公式|オフィシャル|ミュージックビデオ|歌詞|リリック|フル|\bpv\b|teaser|trailer|short\s*ver|\btopic\b|映像/i;
const BRACKET_GROUP = /[(\[（【［〈《][^)\]）】］〉》]*[)\]）】］〉》]/g;
const TAIL_NOISE =
  /\s+(?:official\s*(?:music\s*)?(?:video|audio|mv)|official|music\s*video|lyric\s*video|lyrics?|m\/?v|公式\s*mv|公式|ミュージックビデオ|歌詞付き|歌詞)\s*$/i;

// 「(Official Video)」「【MV】」のような飾りを取り除く
function stripNoise(raw: string): string {
  let s = raw.replace(/#\S+/g, ' ');
  s = s.replace(BRACKET_GROUP, (m) => (NOISE_WORDS.test(m) ? ' ' : m));
  s = s
    .split(/\s*[|｜]\s*/)
    .filter((part, i) => i === 0 || !NOISE_WORDS.test(part))
    .join(' | ');
  for (let i = 0; i < 3; i++) s = s.replace(TAIL_NOISE, '');
  return s.replace(/\s+/g, ' ').trim();
}

// 「YOASOBI Official YouTube Channel」「Ado - Topic」などを、アーティスト名だけにする
function cleanChannel(name: string): string {
  return name
    .replace(/\s*-\s*topic$/i, '')
    .replace(/\s*(?:official\s*)?(?:youtube\s*)?channel$/i, '')
    .replace(/\s*official$/i, '')
    .replace(/vevo$/i, '')
    .replace(/\s*公式(?:チャンネル)?$/, '')
    .replace(/\s*オフィシャル(?:チャンネル)?$/, '')
    .trim();
}

export interface Candidate {
  artist: string;
  track: string;
}

// タイトルとチャンネル名から、「アーティスト／曲名」の組み合わせの候補を作る
export function buildCandidates(rawTitle: string, rawChannel: string): Candidate[] {
  const title = stripNoise(rawTitle);
  const channel = cleanChannel(rawChannel);
  const out: Candidate[] = [];
  const add = (artist: string, track: string): void => {
    const a = artist.trim();
    const t = track.trim();
    if (!t) return;
    if (!out.some((c) => c.artist === a && c.track === t)) out.push({ artist: a, track: t });
  };

  // アーティスト「曲名」 / アーティスト『曲名』
  const jp = title.match(/^(.*?)\s*[「『](.+?)[」』]/);
  if (jp) {
    add(jp[1] || channel, jp[2]);
    add(channel, jp[2]); // タイトルのアーティスト名が日本語読みなどのときは、チャンネル名で試す
  }

  // アーティスト - 曲名（どちらがアーティストか分からないので、両方の順番を試す）
  const parts = title.split(/\s+[-–—―]\s+|\s+\|\s+/).map((p) => stripNoise(p));
  if (parts.length >= 2 && parts[0] && parts[1]) {
    add(parts[0], parts[1]);
    add(parts[1], parts[0]);
  }

  // タイトルが曲名だけで、チャンネルがアーティストの場合
  add(channel, title);
  return out;
}

// ---------- 似ているかの判定 ----------

const norm = (s: string): string =>
  s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length];
}

// 0〜1。1で完全に一致
export function similarity(a: string, b: string): number {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const ratio = 1 - levenshtein(x, y) / Math.max(x.length, y.length);
  if (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x))) {
    return Math.max(ratio, 0.85);
  }
  return ratio;
}

const withoutBrackets = (s: string): string => s.replace(BRACKET_GROUP, ' ');

const NAME_MIN = 0.85;   // 曲名がこれ以上似ていること
const ARTIST_MIN = 0.7;  // アーティスト名がこれ以上似ていること

export interface Scored {
  uri: string;
  name: string;
  artist: string;
  nameScore: number;
  artistScore: number;
}

export interface MatchResult {
  match: Scored | null; // 自信をもって選べた曲
  best: Scored | null;  // いちばん近かった候補（見つからなかったときの参考）
}

const passes = (s: Scored): boolean => s.nameScore >= NAME_MIN && s.artistScore >= ARTIST_MIN;
const combined = (s: Scored): number => s.nameScore * 0.6 + s.artistScore * 0.4;

// Spotifyで探す。曲名もアーティスト名も十分に似ているものだけを選ぶ（違う曲を入れないため）
export async function findSpotifyTrack(title: string, channel: string): Promise<MatchResult> {
  let best: Scored | null = null;

  for (const cand of buildCandidates(title, channel).slice(0, 5)) {
    const t = cand.track.replace(/"/g, ' ');
    const a = cand.artist.replace(/"/g, ' ');
    const queries = a ? [`track:"${t}" artist:"${a}"`, `${t} ${a}`] : [t];

    for (const q of queries) {
      for (const r of await searchTracks(q, 5)) {
        const scored: Scored = {
          uri: r.uri,
          name: r.name,
          artist: r.artists.join(', '),
          nameScore: Math.max(
            similarity(cand.track, r.name),
            similarity(withoutBrackets(cand.track), withoutBrackets(r.name))
          ),
          artistScore: Math.max(0, ...r.artists.map((x) => similarity(cand.artist, x))),
        };
        if (passes(scored) && (!best || !passes(best) || combined(scored) > combined(best))) {
          best = scored;
        } else if (!best || (!passes(best) && combined(scored) > combined(best))) {
          best = scored;
        }
      }
      if (best && passes(best)) return { match: best, best };
    }
  }
  return { match: null, best };
}
