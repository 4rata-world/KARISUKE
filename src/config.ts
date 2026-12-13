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

export interface ServerTagConfig {
  mode: 'notify' | 'kick';                 // 見つけたとき、通知だけか、キックするか
  servers: { id: string; name: string }[]; // 対象のサーバー
}

export interface GuardConfig {
  enabled: boolean;
  action: 'delete' | 'timeout' | 'kick' | 'ban'; // 消したあとの対応
  trustHours: number;           // 参加してから何時間たてば、画像やリンクを貼れるか
  trustedRoleId: string | null; // このロールをもつ人は、いつでも貼れる
  blockLinks: boolean;          // リンクも対象にするか
  allowedDomains?: string[];    // 参加して間もない人でも貼れるリンクのサイト（省略すると、初期の一覧）
}

export interface InviteLockConfig {
  roles: string[];                                     // 招待の作成権限を外したロール（解除のとき戻す）
  overwrites: { channelId: string; targetId: string }[]; // 招待の作成を許可していた、チャンネルごとの設定（解除のとき戻す）
}

export interface HoneypotConfig {
  channels: string[];                       // 書き込むと対応されるチャンネル
  action: 'ban' | 'kick' | 'timeout';       // 対応
  purgeSeconds: number;                     // BANのとき、その人の過去の投稿を、何秒ぶん消すか（0なら消さない）
}

export interface SecretGuardConfig {
  enabled: boolean;
}

export interface StickyEntry {
  title: string | null;
  description: string;
  color: number | null;
  messageId: string | null; // いま投稿されている固定メッセージのID（次に投稿するとき、これを消す）
}

interface GuildSettings {
  logChannel?: string;
  welcome?: WelcomeConfig;
  playlist?: PlaylistConfig;
  release?: ReleaseConfig;
  servertag?: ServerTagConfig;
  guard?: GuardConfig;
  inviteLock?: InviteLockConfig;
  honeypot?: HoneypotConfig;
  secretguard?: SecretGuardConfig;
  sticky?: Record<string, StickyEntry>; // チャンネルID → 固定メッセージ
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
