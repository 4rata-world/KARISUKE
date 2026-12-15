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
  createdAt: number;
}

export type Step =
  | { kind: 'ask'; question: Question }
  | { kind: 'guess'; entry: ArtistEntry }
  | { kind: 'giveup' };

export const normalizeName = (s: string): string =>
  s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');

// ---------- 最初から入っているデータ ----------

function parseSeed(): ArtistEntry[] {
  const entries: ArtistEntry[] = [];
  for (const raw of SEED_TEXT.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [name, aliases, solo, gender, country, debut, tags] = line.split('|');
    const tagSet = new Set((tags ?? '').split(',').map((t) => t.trim()).filter(Boolean));
    const year = Number(debut);
    const features: Features = {
      solo: solo === '1',
      male: gender === 'm',
      female: gender === 'f',
      jp: country === 'jp',
      kr: country === 'kr',
      us: country === 'us',
      uk: country === 'uk',
      d2020: year >= 2020,
      d2015: year >= 2015,
      d2010: year >= 2010,
      d2000: year >= 2000,
      d1990: year < 1990,
    };
    for (const tag of TAGS) features[tag] = tagSet.has(tag);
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
  y: { yes: 1, no: 0.08, unknown: 0.5 },
  py: { yes: 1, no: 0.35, unknown: 0.7 },
  u: { yes: 1, no: 1, unknown: 1 },
  pn: { yes: 0.35, no: 1, unknown: 0.7 },
  n: { yes: 0.08, no: 1, unknown: 0.5 },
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
    createdAt: Date.now(),
  };
}

const total = (s: Session): number => s.pool.reduce((sum, p) => sum + p.weight, 0);

// 「はい」と答えそうな重みの割合
function yesRatio(s: Session, id: string): number {
  const sum = total(s);
  if (sum <= 0) return 0.5;
  let yes = 0;
  for (const p of s.pool) {
    const v = p.entry.features[id];
    yes += p.weight * (v === true ? 1 : v === false ? 0 : 0.5);
  }
  return yes / sum;
}

// 次の質問: 「はい」「いいえ」が半々に近い（いちばん絞り込める）ものを選ぶ
function chooseQuestion(s: Session): Question | null {
  let best: { q: Question; score: number } | null = null;
  let fallback: Question | null = null;
  for (const q of QUESTIONS) {
    if (s.asked.includes(q.id)) continue;
    const p = yesRatio(s, q.id);
    fallback ??= q;
    if (p < 0.03 || p > 0.97) continue; // ほとんど誰も当てはまらない／全員当てはまる質問は、意味がない
    const score = p * (1 - p) * (0.96 + Math.random() * 0.08);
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
  for (const p of s.pool) {
    const v = p.entry.features[q.id];
    p.weight *= v === true ? l.yes : v === false ? l.no : l.unknown;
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

// 次にすること（質問する／当てにいく／降参する）を決める
export function advance(s: Session): Step {
  const sum = total(s);
  if (sum <= 1e-12 || s.guesses >= 3) return { kind: 'giveup' };

  const top = [...s.pool].sort((a, b) => b.weight - a.weight)[0];
  const p = top.weight / sum;
  const n = s.asked.length;
  const canGuess = n >= s.lastGuessAt + 2; // 外したあとは、少なくとも2問は聞いてから、また当てにいく

  const sure = (n >= 6 && p >= 0.6) || (n >= 10 && p >= 0.35) || n >= 14;
  if (canGuess && sure) {
    s.guess = top.entry;
    return { kind: 'guess', entry: top.entry };
  }

  const q = chooseQuestion(s);
  if (!q) {
    // もう絞り込める質問がないので、いちばん可能性の高い人を当てにいく
    s.guess = top.entry;
    return { kind: 'guess', entry: top.entry };
  }
  s.current = q;
  return { kind: 'ask', question: q };
}
