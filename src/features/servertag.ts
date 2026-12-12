// サーバータグ: 参加したとき・発言したとき・プロフィールが変わったときに、タグをチェックする
import { Events, type Client } from 'discord.js';
import { checkMember } from '../servertag.js';
import { errMessage } from '../utils.js';

export function register(client: Client): void {
  const run = (promise: Promise<unknown>): void => {
    promise.catch((err) => console.error('サーバータグのチェックに失敗:', errMessage(err)));
  };

  client.on(Events.GuildMemberAdd, (member) => {
    run(checkMember(member, '参加したとき'));
  });

  client.on(Events.MessageCreate, (message) => {
    if (!message.inGuild() || message.author.bot || message.webhookId || !message.member) return;
    run(checkMember(message.member, '発言したとき'));
  });

  client.on(Events.GuildMemberUpdate, (_old, member) => {
    run(checkMember(member, 'プロフィールが変わったとき'));
  });
}
