import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';

const DIR = './data';
const FILE = `${DIR}/settings.json`;

export interface WelcomeConfig {
  channelId: string;
  message: string;
  roleId: string | null;
  leaveMessage: string | null;
}

export interface PlaylistConfig {
  playlistId: string;
  channelIds: string[];
}

export interface ReleaseArtist {
  id: string;
  name: string;
}

export interface ReleaseConfig {
  channelId: string | null;
  artists: ReleaseArtist[];
  seen: string[]; // 通知済み（または登録時点で既にあった）作品のID
}

interface GuildSettings {
  logChannel?: string;
  welcome?: WelcomeConfig;
  playlist?: PlaylistConfig;
  release?: ReleaseConfig;
}

type Store = Record<string, GuildSettings>;

function load(): Store {
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
  if (!existsSync(FILE)) return {};
  return JSON.parse(readFileSync(FILE, 'utf-8')) as Store;
}

export function getSetting<K extends keyof GuildSettings>(
  guildId: string,
  key: K
): NonNullable<GuildSettings[K]> | null {
  return (load()[guildId]?.[key] ?? null) as NonNullable<GuildSettings[K]> | null;
}

// 全サーバーの、ある設定だけを取り出す
export function listSettings<K extends keyof GuildSettings>(
  key: K
): [string, NonNullable<GuildSettings[K]>][] {
  const out: [string, NonNullable<GuildSettings[K]>][] = [];
  for (const [guildId, settings] of Object.entries(load())) {
    const value = settings[key];
    if (value != null) out.push([guildId, value as NonNullable<GuildSettings[K]>]);
  }
  return out;
}

export function setSetting<K extends keyof GuildSettings>(
  guildId: string,
  key: K,
  value: GuildSettings[K] | null
): void {
  const data = load();
  const guild: GuildSettings = { ...(data[guildId] ?? {}) };
  if (value === null) delete guild[key];
  else guild[key] = value;
  data[guildId] = guild;
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(data, null, 2));
}
