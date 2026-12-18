// アーティストあてゲームの頭脳（Discordには依存しない）
// 候補のアーティストそれぞれに「重み」をもたせて、答えに合わせて重みを増やしたり減らしたりしながら、いちばん可能性の高い人を当てる
import { QUESTIONS, SEED_TEXT, TAGS, type Question } from './akinator-data.js';
import { similarity } from './similarity.js';

export type Answer = 'y' | 'py' | 'u' | 'pn' | 'n'; // はい / たぶんそう / わからない / たぶん違う / いいえ
export type Features = Record<string, boolean>;      // ない（書いてない）ものは「不明」

export interface ArtistEntry {
  key: string;
  name: string;
  aliases: string[];
  features: Features;
}

export interface Votes {
  y: number;
  n: number;
}

// 遊んだ人に教えてもらった情報（data/akinator.json に保存される）
export interface LearnedArtist {
  name: string;
  votes: Record<string, Votes>;
  plays: number;
}

interface Weighted {
  entry: ArtistEntry;
  weight: number;
}

export interface Session {
  id: string;
  userId: string;
  pool: Weighted[];
  asked: string[];
  answers: Record<string, Answer>;
  current: Question | null;
  guess: ArtistEntry | null;
  guesses: number;
  lastGuessAt: number;
  confirmations: number; // 1位と2位を見分けるための質問をした回数
  createdAt: number;
}

export type Step =
  | { kind: 'ask'; question: Question }
  | { kind: 'guess'; entry: ArtistEntry }
  | { kind: 'giveup' };

export const normalizeName = (s: string): string =>
  s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');

// ---------- 最初から入っているデータ ----------

export const COUNTRIES = ['jp', 'kr', 'us', 'uk', 'ca', 'au', 'eu', 'latin', 'cn'];
export const ENGLISH_COUNTRIES = new Set(['us', 'uk', 'ca', 'au']);

// デビュー（結成）の年から、デビュー年の特徴をまとめて作る
export function debutFeatures(year: number): Features {
  return {
    d2023: year >= 2023,
    d2020: year >= 2020,
    d2018: year >= 2018,
    d2015: year >= 2015,
    d2012: year >= 2012,
    d2010: year >= 2010,
    d2008: year >= 2008,
    d2005: year >= 2005,
    d2003: year >= 2003,
    d2000: year >= 2000,
    d1995: year >= 1995,
    d1990: year < 1990,
    d1985: year >= 1985,
    d1980: year < 1980,
    d1970: year < 1970,
  };
}

function parseSeed(): ArtistEntry[] {
  const entries: ArtistEntry[] = [];
  for (const raw of SEED_TEXT.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [name, aliases, solo, gender, country, debut, tags, memberText] = line.split('|');
    const tagSet = new Set((tags ?? '').split(',').map((t) => t.trim()).filter(Boolean));
    const year = Number(debut);
    const features: Features = {
      solo: solo === '1',
      male: gender === 'm',
      female: gender === 'f',
      en: ENGLISH_COUNTRIES.has(country) || tagSet.has('en'),
      d2023: year >= 2023,
      d2020: year >= 2020,
      d2018: year >= 2018,
      d2015: year >= 2015,
      d2012: year >= 2012,
      d2010: year >= 2010,
      d2008: year >= 2008,
      d2005: year >= 2005,
      d2003: year >= 2003,
      d2000: year >= 2000,
      d1995: year >= 1995,
      d1990: year < 1990,
      d1985: year >= 1985,
      d1980: year < 1980,
      d1970: year < 1970,
    };
    // メンバー数: ソロは1人、2人組は2人、グループは書いてあれば使う（書いてなければ不明）
    const count = solo === '1' ? 1 : tagSet.has('duo') ? 2 : memberText ? Number(memberText) : undefined;
    if (count !== undefined) {
      features.m3 = count >= 3;
      features.m5 = count >= 5;
      features.m8 = count >= 8;
    }
    for (const c of COUNTRIES) features[c] = country === c;
    for (const tag of TAGS) features[tag] = tagSet.has(tag);
    // メインのボーカルの性別: ソロや男女どちらかだけのグループは、性別から決まる。混合グループは、タグで決める（なければ不明）
    if (gender === 'f') {
      features.vf = true;
      features.vm = false;
    } else if (gender === 'm') {
      features.vf = false;
      features.vm = true;
    } else if (tagSet.has('vf') || tagSet.has('vm')) {
      features.vf = tagSet.has('vf');
      features.vm = tagSet.has('vm');
    }
    entries.push({
      key: normalizeName(name),
      name,
      aliases: (aliases ?? '').split('/').map((a) => a.trim()).filter(Boolean),
      features,
    });
  }
  return entries;
}

export const SEED: ArtistEntry[] = parseSeed();

// ---------- 教えてもらった情報の反映 ----------

// 票の多いほうを採用する（同数なら「不明」のまま）
export function featuresFromVotes(votes: Record<string, Votes>): Features {
  const features: Features = {};
  for (const [id, v] of Object.entries(votes)) {
    if (v.y > v.n) features[id] = true;
    else if (v.n > v.y) features[id] = false;
  }
  return features;
}

export function buildPool(learned: Record<string, LearnedArtist>): ArtistEntry[] {
  const map = new Map<string, ArtistEntry>();
  for (const e of SEED) map.set(e.key, { ...e, features: { ...e.features } });
  for (const [key, l] of Object.entries(learned)) {
    const decided = featuresFromVotes(l.votes);
    const existing = map.get(key);
    if (existing) Object.assign(existing.features, decided);
    else map.set(key, { key, name: l.name, aliases: [], features: decided });
  }
  return [...map.values()];
}

// 入力された名前が、すでにいるアーティストなら、その key を返す
export function findEntryKey(name: string, pool: ArtistEntry[]): string | null {
  const n = normalizeName(name);
  if (!n) return null;
  for (const e of pool) {
    if (e.key === n || e.aliases.some((a) => normalizeName(a) === n)) return e.key;
  }
  let best: { key: string; score: number } | null = null;
  for (const e of pool) {
    for (const candidate of [e.name, ...e.aliases]) {
      const score = similarity(name, candidate);
      if (!best || score > best.score) best = { key: e.key, score };
    }
  }
  return best && best.score >= 0.88 ? best.key : null;
}

// ---------- ゲームの進行 ----------

// 答えによって、候補の重みにかける数（その特徴をもつ / もたない / 不明）
const LIKELIHOOD: Record<Answer, { yes: number; no: number; unknown: number }> = {
  y: { yes: 1, no: 0.12, unknown: 0.5 },
  py: { yes: 1, no: 0.35, unknown: 0.7 },
  u: { yes: 1, no: 1, unknown: 1 },
  pn: { yes: 0.35, no: 1, unknown: 0.7 },
  n: { yes: 0.12, no: 1, unknown: 0.5 },
};

export function createSession(id: string, userId: string, pool: ArtistEntry[]): Session {
  return {
    id,
    userId,
    pool: pool.map((entry) => ({ entry, weight: 1 })),
    asked: [],
    answers: {},
    current: null,
    guess: null,
    guesses: 0,
    lastGuessAt: -10,
    confirmations: 0,
    createdAt: Date.now(),
  };
}

const total = (s: Session): number => s.pool.reduce((sum, p) => sum + p.weight, 0);

// その特徴を「もつ」とはっきり分かっている人の割合（全員を同じ重さで数える。分からない人は数えない）
function baseRate(s: Session, id: string): number {
  let known = 0;
  let yes = 0;
  for (const p of s.pool) {
    const v = p.entry.features[id];
    if (v === undefined) continue;
    known += 1;
    if (v) yes += 1;
  }
  return known === 0 ? 0.5 : yes / known;
}

// 「はい」と答えそうな重みの割合（分からない候補は、全体の割合で見積もる）
function yesRatio(s: Session, id: string): number {
  const sum = total(s);
  if (sum <= 0) return 0.5;
  const q = baseRate(s, id);
  let yes = 0;
  for (const p of s.pool) {
    const v = p.entry.features[id];
    yes += p.weight * (v === true ? 1 : v === false ? 0 : q);
  }
  return yes / sum;
}

// 次の質問: 「はい」「いいえ」が半々に近い（いちばん絞り込める）ものを選ぶ
function chooseQuestion(s: Session): Question | null {
  let best: { q: Question; score: number } | null = null;
  for (const q of QUESTIONS) {
    if (s.asked.includes(q.id)) continue;
    const p = yesRatio(s, q.id);
    if (p < 0.03 || p > 0.97) continue; // ほとんど誰も当てはまらない／全員当てはまる質問は、意味がない
    // デビュー年の質問は、覚えていない人が多いので、少しだけ後回しにする
    const score = p * (1 - p) * (0.96 + Math.random() * 0.08) * (q.id.startsWith('d') && /^d\d{4}$/.test(q.id) ? 0.85 : 1);
    if (!best || score > best.score) best = { q, score };
  }
  return best?.q ?? null;
}

// 1位と2位を見分けられる質問（2人の答えが、はっきり違うもの）。全体もよく割れるものを優先する
function separatingQuestion(s: Session, a: ArtistEntry, b: ArtistEntry): Question | null {
  let best: { q: Question; score: number } | null = null;
  for (const q of QUESTIONS) {
    if (s.asked.includes(q.id)) continue;
    const va = a.features[q.id];
    const vb = b.features[q.id];
    if (va === undefined || vb === undefined || va === vb) continue;
    const p = yesRatio(s, q.id);
    const score = p * (1 - p) + Math.random() * 0.01;
    if (!best || score > best.score) best = { q, score };
  }
  return best?.q ?? null;
}

export function submitAnswer(s: Session, answer: Answer): void {
  const q = s.current;
  if (!q) return;
  s.asked.push(q.id);
  s.answers[q.id] = answer;
  const l = LIKELIHOOD[answer];
  // 分からない候補は、「はい」「いいえ」の両方を、全体の割合で混ぜて見積もる（情報が少ないだけで、不利にしないため）
  const rate = baseRate(s, q.id);
  const unknown = rate * l.yes + (1 - rate) * l.no;
  for (const p of s.pool) {
    const v = p.entry.features[q.id];
    p.weight *= v === true ? l.yes : v === false ? l.no : unknown;
  }
  s.current = null;
}

export function rejectGuess(s: Session): void {
  const g = s.guess;
  if (g) {
    const p = s.pool.find((x) => x.entry.key === g.key);
    if (p) p.weight = 0;
  }
  s.guess = null;
  s.guesses += 1;
  s.lastGuessAt = s.asked.length;
}

export const MAX_GUESSES = 4;     // 外してよい回数（これだけ外したら降参）
const MAX_QUESTIONS = 24;         // これだけ質問したら、必ず当てにいく
const MAX_CONFIRMATIONS = 3;      // 1位と2位を見分けるための、念押しの質問の上限

// 次にすること（質問する／当てにいく／降参する）を決める
export function advance(s: Session): Step {
  const sum = total(s);
  if (sum <= 1e-12 || s.guesses >= MAX_GUESSES) return { kind: 'giveup' };

  const sorted = [...s.pool].sort((a, b) => b.weight - a.weight);
  const top = sorted[0];
  const second = sorted[1];
  const p = top.weight / sum;
  const n = s.asked.length;
  const canGuess = n >= s.lastGuessAt + 2; // 外したあとは、少なくとも2問は聞いてから、また当てにいく

  // 自信があるか: 質問が少ないうちは高く、増えるほど低くてよい
  const sure =
    (n >= 4 && p >= 0.95) ||
    (n >= 5 && p >= 0.8) ||
    (n >= 8 && p >= 0.55) ||
    (n >= 12 && p >= 0.3) ||
    n >= 16;

  if (canGuess && sure) {
    // 2位が僅差なら、当てにいく前に、1位と2位を見分ける質問を先にする
    if (second && second.weight >= top.weight * 0.35 && s.confirmations < MAX_CONFIRMATIONS && n < MAX_QUESTIONS) {
      const q = separatingQuestion(s, top.entry, second.entry);
      if (q) {
        s.confirmations += 1;
        s.current = q;
        return { kind: 'ask', question: q };
      }
    }
    s.guess = top.entry;
    return { kind: 'guess', entry: top.entry };
  }

  const q = n >= MAX_QUESTIONS ? null : chooseQuestion(s);
  if (!q) {
    // もう絞り込める質問がないので、いちばん可能性の高い人を当てにいく
    s.guess = top.entry;
    return { kind: 'guess', entry: top.entry };
  }
  s.current = q;
  return { kind: 'ask', question: q };
}
