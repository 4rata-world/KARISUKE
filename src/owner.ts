import { Team, type Client } from 'discord.js';
import { errMessage } from './utils.js';

let ownerIdCache: string | null = null;

// Botの持ち主（開発者アカウント。チーム所有ならチームのオーナー）のユーザーID
async function getOwnerId(client: Client<true>): Promise<string | null> {
  if (ownerIdCache) return ownerIdCache;
  const app = await client.application.fetch();
  const owner = app.owner;
  ownerIdCache = owner instanceof Team ? (owner.ownerId ?? owner.id) : (owner?.id ?? null);
  return ownerIdCache;
}

export async function isBotOwner(client: Client<true>, userId: string): Promise<boolean> {
  return userId === (await getOwnerId(client));
}

// 同じ内容のDMは、連続して届かないように10分に1回までにする
const COOLDOWN_MS = 10 * 60 * 1000;
const lastSent = new Map<string, number>();

// Botの持ち主にDMで知らせる（失敗の通知用）
export async function notifyOwner(client: Client, content: string, key = content): Promise<void> {
  if (!client.isReady()) return;
  const now = Date.now();
  const last = lastSent.get(key);
  if (last && now - last < COOLDOWN_MS) return;
  lastSent.set(key, now);

  try {
    const ownerId = await getOwnerId(client);
    if (!ownerId) return;
    const user = await client.users.fetch(ownerId);
    await user.send(content.slice(0, 2000));
  } catch (err) {
    console.error('持ち主へのDM送信に失敗:', errMessage(err));
  }
}
