import { randomBytes } from 'crypto';
import { buildPool, createSession, type Session } from './akinator-engine.js';
import { getLearned } from './akinator-store.js';

const EXPIRE_MS = 30 * 60 * 1000;
const sessions = new Map<string, Session>();

export function startSession(userId: string): Session {
  const id = randomBytes(4).toString('hex');
  const session = createSession(id, userId, buildPool(getLearned()));
  sessions.set(id, session);
  return session;
}

export const getSession = (id: string): Session | undefined => sessions.get(id);
export const endSession = (id: string): void => void sessions.delete(id);

// 30分たったゲームは、忘れる
setInterval(() => {
  const limit = Date.now() - EXPIRE_MS;
  for (const [id, s] of sessions) if (s.createdAt < limit) sessions.delete(id);
}, 5 * 60 * 1000).unref();
