// 好みのデータ（data/taste.json）。サーバーごと・人ごとに、好きなアーティストを覚える
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { errMessage } from './utils.js';

const DIR = './data';
const FILE = `${DIR}/taste.json`;

export interface TasteArtist {
  name: string;
  weight: number;      // 共有するたびに+1、/taste add で追加すると3以上
  genres: string[];
  manual: boolean;     // /taste add で自分で挙げたアーティスト
  checked?: string;    // ジャンルを調べ直した日（日本時間のYYYY-MM-DD）
}

export interface TasteProfile {
  optOut: boolean;                       // true なら、記録もガチャも使わない
  artists: Record<string, TasteArtist>;  // アーティストID → 情報
  tracks: string[];                      // 共有した曲（URI。新しい順に最大300）
  seen: string[];                        // ガチャで出た曲（URI。新しい順に最大300）
  pulls: { date: string; count: number }; // 今日引いた回数
}

export interface SharedTrack {
  uri: string;
  name: string;
  artists: string[];
  artistIds: string[];
  genres: string[];
  by: string;                 // 共有した人のユーザーID
  image: string | null;
}

interface Store {
  users: Record<string, Record<string, TasteProfile>>; // サーバーID → ユーザーID → 好み
  shared: Record<string, SharedTrack[]>;               // サーバーID → 共有された曲（最大1500）
}

let store: Store = { users: {}, shared: {} };
try {
  if (existsSync(FILE)) store = JSON.parse(readFileSync(FILE, 'utf-8')) as Store;
} catch (err) {
  console.error('taste.json の読み込みに失敗:', errMessage(err));
}

export function save(): void {
  try {
    if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
    writeFileSync(FILE, JSON.stringify(store));
  } catch (err) {
    console.error('taste.json の保存に失敗:', errMessage(err));
  }
}

const emptyProfile = (): TasteProfile => ({
  optOut: false,
  artists: {},
  tracks: [],
  seen: [],
  pulls: { date: '', count: 0 },
});

export function getProfile(guildId: string, userId: string): TasteProfile {
  const guild = (store.users[guildId] ??= {});
  return (guild[userId] ??= emptyProfile());
}

export function sharedTracks(guildId: string): SharedTrack[] {
  return store.shared[guildId] ?? [];
}

export function addShared(guildId: string, track: SharedTrack): void {
  const list = (store.shared[guildId] ??= []);
  list.push(track);
  if (list.length > 1500) list.splice(0, list.length - 1500);
}

// その人のデータをすべて消して、記録を止める
export function forgetUser(guildId: string, userId: string): void {
  if (store.users[guildId]) delete store.users[guildId][userId];
  if (store.shared[guildId]) store.shared[guildId] = store.shared[guildId].filter((t) => t.by !== userId);
  getProfile(guildId, userId).optOut = true;
  save();
}

// ジャンルごとの重み（アーティストの重みを足し合わせる）
export function genreWeights(profile: TasteProfile): [string, number][] {
  const map = new Map<string, number>();
  for (const a of Object.values(profile.artists)) {
    for (const g of a.genres) map.set(g, (map.get(g) ?? 0) + a.weight);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

// 日本時間の YYYY-MM-DD
export const today = (): string =>
  new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
