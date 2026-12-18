// アーティストの情報を、MusicBrainz（無料。キー不要）で調べて、アーティストあての特徴にする
// ※ MusicBrainz は、1秒に1回までのお願いがあるので、呼び出す側で間隔をあけてください
import { COUNTRIES, ENGLISH_COUNTRIES, debutFeatures } from './akinator-engine.js';
import { featuresFromGenres } from './akinator-store.js';
import { similarity } from './similarity.js';

const USER_AGENT = 'translater-discord-bot/1.0 (https://github.com/4rata-world/translater)';

export interface MbArtist {
  name: string;
  score?: number;
  type?: string;     // Person / Group
  gender?: string;   // Male / Female
  country?: string;  // JP, US, GB など
  'life-span'?: { begin?: string; ended?: boolean | null };
  tags?: { name: string; count?: number }[];
}

export async function lookupMusicBrainz(name: string): Promise<MbArtist | null> {
  const query = `artist:"${name.replace(/["\\]/g, ' ')}"`;
  const params = new URLSearchParams({ query, fmt: 'json', limit: '3' });
  const res = await fetch(`https://musicbrainz.org/ws/2/artist/?${params}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`MusicBrainz ${res.status}`);
  const data = (await res.json()) as { artists?: MbArtist[] };
  // 検索の点数が高く、名前がよく似ているものだけを選ぶ（別人を避けるため）
  return (
    (data.artists ?? []).find((a) => (a.score ?? 0) >= 90 && similarity(name, a.name) >= 0.85) ?? null
  );
}

const EUROPE = new Set([
  'DE', 'FR', 'SE', 'NO', 'DK', 'FI', 'IT', 'NL', 'BE', 'IE', 'AT', 'CH', 'PL', 'PT', 'GR', 'CZ', 'RU', 'UA', 'IS', 'HU', 'RO',
]);
const LATIN = new Set(['MX', 'AR', 'CO', 'PR', 'CL', 'PE', 'VE', 'CU', 'DO', 'ES', 'BR']);
const CHINA = new Set(['CN', 'TW', 'HK', 'MO']);

function countryCode(iso: string): string | null {
  if (iso === 'JP') return 'jp';
  if (iso === 'KR') return 'kr';
  if (iso === 'US') return 'us';
  if (iso === 'GB') return 'uk';
  if (iso === 'CA') return 'ca';
  if (iso === 'AU') return 'au';
  if (CHINA.has(iso)) return 'cn';
  if (LATIN.has(iso)) return 'latin';
  if (EUROPE.has(iso)) return 'eu';
  return null; // 上のどれでもない国
}

// MusicBrainz の情報から、特徴（true / false）を作る。分からないものは、入れない
export function featuresFromMusicBrainz(a: MbArtist): Record<string, boolean> {
  const f: Record<string, boolean> = {};

  if (a.type === 'Person') {
    f.solo = true;
    f.duo = false;
    f.band = false;
    if (a.gender === 'Male') Object.assign(f, { male: true, female: false, vm: true, vf: false });
    if (a.gender === 'Female') Object.assign(f, { male: false, female: true, vf: true, vm: false });
  } else if (a.type === 'Group') {
    f.solo = false;
  }

  if (a.country) {
    const code = countryCode(a.country);
    for (const c of COUNTRIES) f[c] = code === c;
    if (code) f.en = ENGLISH_COUNTRIES.has(code);
  }

  // 結成の年: グループだけ使う（個人の場合は、生まれた年なので、デビュー年にはならない）
  const begin = a['life-span']?.begin;
  const year = begin ? Number(begin.slice(0, 4)) : NaN;
  if (a.type === 'Group' && Number.isFinite(year)) Object.assign(f, debutFeatures(year));

  if (a['life-span']?.ended === true) f.ended = true;

  // タグ（ジャンルなど）: 人気のあるタグだけ使う
  const tags = (a.tags ?? []).filter((t) => (t.count ?? 0) >= 1).map((t) => t.name);
  Object.assign(f, featuresFromGenres(tags));
  return f;
}
