import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';

const DATA_DIR = './data';
const CHANNELS_FILE = `${DATA_DIR}/channels.json`;
const BANNED_FILE = `${DATA_DIR}/banned.json`;

export interface ChannelInfo {
  guildId: string;
  guildName: string;
  channelName: string;
  webhookId: string;
  webhookToken: string;
  language: string | null;
  paused?: boolean;
}

type ChannelMap = Record<string, ChannelInfo>;
type BannedMap = Record<string, string[]>;

function ensureDataDir(): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function loadChannels(): ChannelMap {
  ensureDataDir();
  if (!existsSync(CHANNELS_FILE)) return {};
  return JSON.parse(readFileSync(CHANNELS_FILE, 'utf-8')) as ChannelMap;
}

function saveChannels(data: ChannelMap): void {
  ensureDataDir();
  writeFileSync(CHANNELS_FILE, JSON.stringify(data, null, 2));
}

export function getAll(): ChannelMap {
  return loadChannels();
}

export function get(channelId: string): ChannelInfo | null {
  return loadChannels()[channelId] ?? null;
}

export function add(channelId: string, info: ChannelInfo): void {
  const data = loadChannels();
  data[channelId] = info;
  saveChannels(data);
}

export function remove(channelId: string): void {
  const data = loadChannels();
  delete data[channelId];
  saveChannels(data);
}

export function has(channelId: string): boolean {
  return channelId in loadChannels();
}

// guildId を渡すと、そのサーバーのチャンネルだけ返す
export function list(guildId?: string): (ChannelInfo & { channelId: string })[] {
  return Object.entries(loadChannels())
    .filter(([, info]) => !guildId || info.guildId === guildId)
    .map(([channelId, info]) => ({ channelId, ...info }));
}

// BANリストはサーバーごと: { "guildId": ["userId", ...] }
function loadBanned(): BannedMap {
  ensureDataDir();
  if (!existsSync(BANNED_FILE)) return {};
  const data = JSON.parse(readFileSync(BANNED_FILE, 'utf-8')) as BannedMap | unknown[];
  return Array.isArray(data) ? {} : data; // 旧形式（全サーバー共通）は破棄
}

function saveBanned(data: BannedMap): void {
  ensureDataDir();
  writeFileSync(BANNED_FILE, JSON.stringify(data, null, 2));
}

export function getBannedUsers(guildId: string): string[] {
  return loadBanned()[guildId] ?? [];
}

export function banUser(guildId: string, userId: string): void {
  const data = loadBanned();
  const banned = data[guildId] ?? [];
  if (!banned.includes(userId)) banned.push(userId);
  data[guildId] = banned;
  saveBanned(data);
}

export function unbanUser(guildId: string, userId: string): void {
  const data = loadBanned();
  data[guildId] = (data[guildId] ?? []).filter((id) => id !== userId);
  saveBanned(data);
}
