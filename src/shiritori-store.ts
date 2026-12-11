// しりとりのデータ保存（data/shiritori.json）
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { errMessage } from './utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, '..', 'data');
const file = path.join(dir, 'shiritori.json');

export const FIRST_WORD = 'しりとり';

export interface ShiritoriState {
  guildId: string;
  active: boolean;
  lastWord: string;         // 最後に出た言葉（表示用）
  required: string;         // 次の言葉の最初の文字
  used: string[];           // 出た言葉（ひらがなの読み）
  chain: number;            // いまの連鎖の数
  best: number;             // 最高記録
  lastUserId: string | null;
}

// { [channelId]: ShiritoriState }
let data: Record<string, ShiritoriState> = {};
try {
  if (existsSync(file)) data = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, ShiritoriState>;
} catch (err) {
  console.error('shiritori.json の読み込みに失敗:', errMessage(err));
}

export function save(): void {
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('shiritori.json の保存に失敗:', errMessage(err));
  }
}

export const getGame = (channelId: string): ShiritoriState | undefined => data[channelId];

// 新しいゲームを始める（最高記録は引き継ぐ）
export function startGame(channelId: string, guildId: string): ShiritoriState {
  const best = data[channelId]?.best ?? 0;
  data[channelId] = resetState(guildId, best, true);
  save();
  return data[channelId];
}

export function resetState(guildId: string, best: number, active: boolean): ShiritoriState {
  return {
    guildId,
    active,
    lastWord: FIRST_WORD,
    required: 'り',
    used: [FIRST_WORD],
    chain: 0,
    best,
    lastUserId: null,
  };
}

export function stopGame(channelId: string): void {
  const game = data[channelId];
  if (game) game.active = false;
  save();
}
