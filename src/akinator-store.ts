// アーティストあてゲームで、遊んだ人に教えてもらった情報（data/akinator.json）
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import {
  buildPool, findEntryKey, normalizeName,
  type Answer, type LearnedArtist,
} from './akinator-engine.js';
import { errMessage } from './utils.js';

const DIR = './data';
const FILE = `${DIR}/akinator.json`;

let learned: Record<string, LearnedArtist> = {};
try {
  if (existsSync(FILE)) learned = JSON.parse(readFileSync(FILE, 'utf-8')) as Record<string, LearnedArtist>;
} catch (err) {
  console.error('akinator.json の読み込みに失敗:', errMessage(err));
}

function save(): void {
  try {
    if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
    writeFileSync(FILE, JSON.stringify(learned));
  } catch (err) {
    console.error('akinator.json の保存に失敗:', errMessage(err));
  }
}

export const getLearned = (): Record<string, LearnedArtist> => learned;

// 遊んだときの答えを、そのアーティストの特徴として覚える（答えが「はい」「いいえ」なら1票、「たぶん」なら0.5票）
// 当たったとき（key を渡す）と、降参して名前を教えてもらったときの、どちらでも使う
export function learn(name: string, answers: Record<string, Answer>, knownKey?: string): string {
  const pool = buildPool(learned);
  const key = knownKey ?? findEntryKey(name, pool) ?? normalizeName(name);
  const displayName = pool.find((e) => e.key === key)?.name ?? name.trim();

  const entry = (learned[key] ??= { name: displayName, votes: {}, plays: 0 });
  for (const [id, answer] of Object.entries(answers)) {
    if (answer === 'u') continue;
    const vote = (entry.votes[id] ??= { y: 0, n: 0 });
    const weight = answer === 'y' || answer === 'n' ? 1 : 0.5;
    if (answer === 'y' || answer === 'py') vote.y += weight;
    else vote.n += weight;
  }
  entry.plays += 1;
  save();
  return displayName;
}
