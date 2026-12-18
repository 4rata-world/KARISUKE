// Spotify Web API（プレイリストへの追加だけ使う）
// 2026年2月の変更後のエンドポイント（/playlists/{id}/items）を使っている
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { requireEnv } from './utils.js';

const DIR = './data';
const FILE = `${DIR}/spotify.json`;
const SCOPES = [
  'playlist-modify-public',
  'playlist-modify-private',
  'playlist-read-private',
  'playlist-read-collaborative',
].join(' ');

const redirectUri = (): string => process.env.SPOTIFY_REDIRECT_URI ?? 'https://example.com/callback';

interface TokenStore {
  refreshToken: string;
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
}

function loadStore(): TokenStore | null {
  if (!existsSync(FILE)) return null;
  const data = JSON.parse(readFileSync(FILE, 'utf-8')) as Partial<TokenStore>;
  return data.refreshToken ? { refreshToken: data.refreshToken } : null;
}

function saveStore(store: TokenStore): void {
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(store, null, 2));
}

export const isLinked = (): boolean => loadStore() !== null;

// ---------- 認証（Botの持ち主が一度だけ行う） ----------

export function buildAuthUrl(): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: requireEnv('SPOTIFY_CLIENT_ID'),
    scope: SCOPES,
    redirect_uri: redirectUri(),
    show_dialog: 'true',
  });
  return `https://accounts.spotify.com/authorize?${params}`;
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const basic = Buffer.from(
    `${requireEnv('SPOTIFY_CLIENT_ID')}:${requireEnv('SPOTIFY_CLIENT_SECRET')}`
  ).toString('base64');
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Spotifyの認証に失敗 (${res.status}): ${await res.text()}`);
  return (await res.json()) as TokenResponse;
}

let access: { token: string; expiresAt: number } | null = null;

export async function exchangeCode(code: string): Promise<void> {
  const r = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri(),
  });
  if (!r.refresh_token) throw new Error('refresh_token を受け取れませんでした');
  saveStore({ refreshToken: r.refresh_token });
  access = { token: r.access_token, expiresAt: Date.now() + r.expires_in * 1000 };
}

async function getAccessToken(): Promise<string> {
  if (access && Date.now() < access.expiresAt - 60_000) return access.token;
  const store = loadStore();
  if (!store) throw new Error('Spotifyが未連携です');
  const r = await tokenRequest({ grant_type: 'refresh_token', refresh_token: store.refreshToken });
  access = { token: r.access_token, expiresAt: Date.now() + r.expires_in * 1000 };
  if (r.refresh_token) saveStore({ refreshToken: r.refresh_token });
  return access.token;
}

// ---------- API呼び出し ----------

async function api<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const send = async (): Promise<Response> =>
    fetch(path.startsWith('http') ? path : `https://api.spotify.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${await getAccessToken()}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
  let res = await send();
  // 短い時間にたくさん呼びすぎたとき（429）は、言われた秒数だけ待ってやり直す
  for (let retry = 0; res.status === 429 && retry < 2; retry++) {
    const seconds = Number(res.headers.get('retry-after') ?? 2);
    const wait = Math.min(Number.isFinite(seconds) ? seconds : 2, 30);
    await new Promise((resolve) => setTimeout(resolve, wait * 1000 + 500));
    res = await send();
  }
  if (!res.ok) {
    let message = res.statusText;
    try {
      const err = (await res.json()) as { error?: { message?: string } };
      message = err.error?.message ?? message;
    } catch {
      // JSONでないエラーはそのまま
    }
    throw new Error(`Spotify API ${res.status}: ${message}`);
  }
  return (await res.json()) as T;
}

export interface PlaylistInfo {
  name: string;
  ownerId: string;
  meId: string;
}

export async function getPlaylistInfo(playlistId: string): Promise<PlaylistInfo> {
  const fields = new URLSearchParams({ fields: 'name,owner(id)' });
  const [playlist, me] = await Promise.all([
    api<{ name: string; owner: { id: string } }>('GET', `/playlists/${playlistId}?${fields}`),
    api<{ id: string }>('GET', '/me'),
  ]);
  return { name: playlist.name, ownerId: playlist.owner.id, meId: me.id };
}

export async function getAccountName(): Promise<string> {
  const me = await api<{ id: string; display_name?: string | null }>('GET', '/me');
  return me.display_name ?? me.id;
}

interface PlaylistTrack {
  uri?: string;
  artists?: { id?: string; name?: string }[];
}

interface PlaylistItemsPage {
  items: { item?: PlaylistTrack | null; track?: PlaylistTrack | null }[];
  next: string | null;
}

async function getPlaylistUris(playlistId: string): Promise<Set<string>> {
  const uris = new Set<string>();
  let url: string | null = `/playlists/${playlistId}/items?limit=50`;
  for (let page = 0; url && page < 200; page++) {
    const data: PlaylistItemsPage = await api<PlaylistItemsPage>('GET', url);
    for (const entry of data.items) {
      const uri = (entry.item ?? entry.track)?.uri;
      if (uri) uris.add(uri);
    }
    url = data.next;
  }
  return uris;
}

// プレイリストの曲のメインアーティスト（各曲の最初のアーティスト）を、曲数の多い順に返す
export async function getPlaylistArtists(
  playlistId: string
): Promise<{ id: string | null; name: string; count: number }[]> {
  const counts = new Map<string, { id: string | null; name: string; count: number }>();
  let url: string | null = `/playlists/${playlistId}/items?limit=50`;
  for (let page = 0; url && page < 200; page++) {
    const data: PlaylistItemsPage = await api<PlaylistItemsPage>('GET', url);
    for (const entry of data.items) {
      const main = (entry.item ?? entry.track)?.artists?.[0];
      const name = main?.name?.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const current = counts.get(key);
      if (current) current.count++;
      else counts.set(key, { id: main?.id ?? null, name, count: 1 });
    }
    url = data.next;
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

// プレイリストの中身を覚えておいて、重複追加を防ぐ
const known = new Map<string, Set<string>>();

export function forgetPlaylist(playlistId: string): void {
  known.delete(playlistId);
}

export async function addNewTracks(
  playlistId: string,
  uris: string[]
): Promise<{ added: number; skipped: number }> {
  let existing = known.get(playlistId);
  if (!existing) {
    try {
      existing = await getPlaylistUris(playlistId);
      known.set(playlistId, existing);
    } catch (err) {
      console.warn('プレイリストの中身を取得できず、重複チェックなしで追加します:', err);
      existing = new Set();
    }
  }

  const fresh = uris.filter((u) => !existing.has(u));
  for (let i = 0; i < fresh.length; i += 100) {
    await api('POST', `/playlists/${playlistId}/items`, { uris: fresh.slice(i, i + 100) });
  }
  for (const u of fresh) existing.add(u);
  return { added: fresh.length, skipped: uris.length - fresh.length };
}

// ---------- 検索 ----------

export interface SpotifyTrack {
  uri: string;
  name: string;
  artists: string[];
}

// 曲を検索する（2026年2月の変更で、1回に取れるのは最大10件）
export async function searchTracks(query: string, limit = 5): Promise<SpotifyTrack[]> {
  const params = new URLSearchParams({ q: query, type: 'track', limit: String(limit) });
  const data = await api<{
    tracks?: { items: ({ uri: string; name: string; artists: { name: string }[] } | null)[] };
  }>('GET', `/search?${params}`);
  const items = data.tracks?.items ?? [];
  return items
    .filter((t): t is NonNullable<typeof t> => t !== null)
    .map((t) => ({ uri: t.uri, name: t.name, artists: t.artists.map((a) => a.name) }));
}

// ---------- 曲・アーティスト・アルバムの取得（好みガチャ用） ----------

export interface SpotifyTrackInfo {
  id: string;
  uri: string;
  name: string;
  artists: { id: string; name: string }[];
  image: string | null;
  url: string;
}

interface RawTrack {
  id: string;
  uri: string;
  name: string;
  artists: { id: string; name: string }[];
  album?: { images?: { url: string }[] };
  external_urls?: { spotify?: string };
}

function toTrackInfo(t: RawTrack, fallbackImage: string | null = null): SpotifyTrackInfo {
  return {
    id: t.id,
    uri: t.uri,
    name: t.name,
    artists: t.artists.map((a) => ({ id: a.id, name: a.name })),
    image: t.album?.images?.[0]?.url ?? fallbackImage,
    url: t.external_urls?.spotify ?? `https://open.spotify.com/track/${t.id}`,
  };
}

export async function getTrack(id: string): Promise<SpotifyTrackInfo> {
  return toTrackInfo(await api<RawTrack>('GET', `/tracks/${id}`));
}

export interface ArtistInfo {
  id: string;
  name: string;
  genres: string[];
}

// アーティスト情報（ジャンルつき）。同じアーティストを何度も調べないように覚えておく
const artistCache = new Map<string, ArtistInfo>();

function rememberArtist(a: { id: string; name: string; genres?: string[] }): ArtistInfo {
  const info: ArtistInfo = { id: a.id, name: a.name, genres: a.genres ?? [] };
  artistCache.set(a.id, info);
  if (artistCache.size > 3000) {
    const oldest = artistCache.keys().next().value;
    if (oldest !== undefined) artistCache.delete(oldest);
  }
  return info;
}

// 覚えている情報を使わずに、Spotifyから最新のアーティスト情報（ジャンルつき）を取り直す
export async function fetchArtistFresh(id: string): Promise<ArtistInfo> {
  return rememberArtist(await api<{ id: string; name: string; genres?: string[] }>('GET', `/artists/${id}`));
}

export async function getArtistInfo(id: string): Promise<ArtistInfo> {
  const cached = artistCache.get(id);
  if (cached) return cached;
  return rememberArtist(await api<{ id: string; name: string; genres?: string[] }>('GET', `/artists/${id}`));
}

export async function searchSpotifyArtists(
  query: string,
  limit = 5,
  offset = 0
): Promise<ArtistInfo[]> {
  const params = new URLSearchParams({
    q: query,
    type: 'artist',
    limit: String(limit),
    offset: String(offset),
  });
  const data = await api<{
    artists?: { items: ({ id: string; name: string; genres?: string[] } | null)[] };
  }>('GET', `/search?${params}`);
  return (data.artists?.items ?? [])
    .filter((a): a is NonNullable<typeof a> => a !== null)
    .map(rememberArtist);
}

export async function searchTrackInfos(
  query: string,
  limit = 10,
  offset = 0
): Promise<SpotifyTrackInfo[]> {
  const params = new URLSearchParams({
    q: query,
    type: 'track',
    limit: String(limit),
    offset: String(offset),
  });
  const data = await api<{ tracks?: { items: (RawTrack | null)[] } }>('GET', `/search?${params}`);
  return (data.tracks?.items ?? [])
    .filter((t): t is RawTrack => t !== null)
    .map((t) => toTrackInfo(t));
}

export interface AlbumRef {
  id: string;
  name: string;
  image: string | null;
}

// アーティストのアルバムとシングル
export async function getArtistAlbums(
  artistId: string,
  limit = 10,
  offset = 0,
  groups = 'album,single'
): Promise<{ total: number; items: AlbumRef[] }> {
  const params = new URLSearchParams({
    include_groups: groups,
    limit: String(limit),
    offset: String(offset),
  });
  const data = await api<{
    total: number;
    items: { id: string; name: string; images?: { url: string }[] }[];
  }>('GET', `/artists/${artistId}/albums?${params}`);
  return {
    total: data.total,
    items: data.items.map((a) => ({ id: a.id, name: a.name, image: a.images?.[0]?.url ?? null })),
  };
}

export async function getAlbumTracks(albumId: string, image: string | null): Promise<SpotifyTrackInfo[]> {
  const data = await api<{ items: RawTrack[] }>('GET', `/albums/${albumId}/tracks?limit=50`);
  return data.items.map((t) => toTrackInfo(t, image));
}

// ---------- リンクの読み取り ----------

export function parsePlaylistId(input: string): string | null {
  const m =
    input.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?playlist\/([A-Za-z0-9]{22})/) ??
    input.match(/spotify:playlist:([A-Za-z0-9]{22})/) ??
    input.match(/^([A-Za-z0-9]{22})$/);
  return m ? m[1] : null;
}

const TRACK_RE = /(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/|spotify:track:)([A-Za-z0-9]{22})/g;
const SHORT_RE = /https?:\/\/spotify\.link\/[A-Za-z0-9_-]+/g;

// メッセージ中のSpotifyの曲リンク（短縮リンクも）を spotify:track:ID の形にして返す
export async function extractTrackUris(text: string): Promise<string[]> {
  const ids = new Set<string>();
  const scan = (s: string): void => {
    for (const m of s.matchAll(TRACK_RE)) ids.add(m[1]);
  };
  scan(text);

  const shortLinks = [...text.matchAll(SHORT_RE)].map((m) => m[0]).slice(0, 3);
  for (const url of shortLinks) {
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(5000) });
      scan(res.url);
    } catch {
      // 展開できない短縮リンクは無視
    }
  }
  return [...ids].slice(0, 20).map((id) => `spotify:track:${id}`);
}
