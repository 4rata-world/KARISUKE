import { Team, type Client } from 'discord.js';

// Botの持ち主（開発者アカウント。チーム所有ならチームのオーナー）かどうか
export async function isBotOwner(client: Client<true>, userId: string): Promise<boolean> {
  const app = await client.application.fetch();
  const owner = app.owner;
  const ownerId = owner instanceof Team ? (owner.ownerId ?? owner.id) : owner?.id;
  return userId === ownerId;
}
