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
export function learn(
  name: string,
  answers: Record<string, Answer>,
  knownKey?: string
): { key: string; name: string } {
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
  return { key, name: displayName };
}

// Spotifyのジャンルの名前から、特徴を割り出すための対応表
const GENRE_RULES: [string, RegExp][] = [
  ['rock', /rock|punk|grunge|emo/],
  ['metal', /metal/],
  ['punk', /punk|hardcore|screamo/],
  ['indie', /indie|alternative|shoegaze|dream pop/],
  ['hiphop', /hip hop|\brap\b|trap|drill/],
  ['rnb', /r&b|soul|funk/],
  ['electronic', /electro|edm|house|techno|trance|dubstep|synth|dance/],
  ['idol', /idol|k-pop|boy group|girl group/],
  ['anime', /anime|seiyuu/],
  ['net', /vocaloid|utaite/],
  ['sw', /singer-songwriter/],
  ['jazz', /jazz|blues|swing/],
  ['folk', /folk|acoustic|americana|bluegrass/],
  ['reggae', /reggae|\bska\b|dancehall/],
  ['country', /country|nashville/],
  ['pop', /pop/],
  ['enka', /enka|kayokyoku/],
  ['citypop', /city pop/],
  ['vk', /visual kei/],
  ['ballad', /ballad/],
  ['jp', /\bj-|japanese|city pop|visual kei|vocaloid|enka|anime/],
  ['kr', /k-pop|korean|k-rap|k-ballad/],
  ['uk', /british|\buk\b|brit/],
  ['cn', /mandopop|cantopop|c-pop|chinese/],
  ['latin', /latin|reggaeton|spanish|bachata|salsa|mexican/],
];

// Spotifyのジャンルの名前から、当てはまる特徴を割り出す（当てはまるものだけ。当てはまらないものは、不明のまま）
export function featuresFromGenres(genres: string[]): Record<string, boolean> {
  const text = genres.join(' ').toLowerCase();
  const features: Record<string, boolean> = {};
  for (const [id, re] of GENRE_RULES) if (re.test(text)) features[id] = true;
  return features;
}

// Spotifyのジャンルから分かった特徴を、票として足す（1.5票）。足した特徴の数を返す
export function learnGenres(key: string, genres: string[]): number {
  const entry = learned[key];
  if (!entry || genres.length === 0) return 0;
  let count = 0;
  for (const id of Object.keys(featuresFromGenres(genres))) {
    const vote = (entry.votes[id] ??= { y: 0, n: 0 });
    vote.y += 1.5;
    count += 1;
  }
  if (count > 0) save();
  return count;
}

// まだいないアーティストを、特徴つきで新しく足す（true は「はい」、false は「いいえ」の票）
// すでに最初のデータや、教えてもらったデータにいる人は、変えずに、何もしない。新しく足したら true
export function addArtistWithFeatures(
  name: string,
  features: Record<string, boolean>,
  weight = 1.5
): boolean {
  const entries = Object.entries(features);
  if (entries.length === 0) return false;
  if (findEntryKey(name, buildPool(learned)) !== null) return false;

  const key = normalizeName(name);
  const entry = (learned[key] ??= { name: name.trim(), votes: {}, plays: 0 });
  for (const [id, value] of entries) {
    const vote = (entry.votes[id] ??= { y: 0, n: 0 });
    if (value) vote.y += weight;
    else vote.n += weight;
  }
  save();
  return true;
}
