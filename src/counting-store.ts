// カウント機能のデータ保存（data/counting.json）
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { errMessage } from './utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, '..', 'data');
const file = path.join(dir, 'counting.json');

export interface CountingState {
  guildId: string;
  current: number;
  best: number;
  lastUserId: string | null;
}

// { [channelId]: { guildId, current, best, lastUserId } }
let data: Record<string, CountingState> = {};
try {
  if (existsSync(file)) data = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, CountingState>;
} catch (err) {
  console.error('counting.json の読み込みに失敗:', errMessage(err));
}

function save(): void {
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('counting.json の保存に失敗:', errMessage(err));
  }
}

export const getChannel = (channelId: string): CountingState | undefined => data[channelId];
export const allChannels = (): Record<string, CountingState> => data;

export function enable(channelId: string, guildId: string): CountingState {
  data[channelId] = data[channelId] ?? { guildId, current: 0, best: 0, lastUserId: null };
  data[channelId].guildId = guildId;
  save();
  return data[channelId];
}

export function disable(channelId: string): void {
  delete data[channelId];
  save();
}

export { save };
