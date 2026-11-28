import { Events, type Client, type GuildMember, type PartialGuildMember } from 'discord.js';
import { getSetting } from '../config.js';
import { roleProblem } from './roles.js';
import { errMessage } from '../utils.js';

function fill(text: string, member: GuildMember | PartialGuildMember): string {
  return text
    .replaceAll('{user}', `<@${member.id}>`)
    .replaceAll('{name}', member.user?.username ?? '誰か')
    .replaceAll('{server}', member.guild.name)
    .replaceAll('{count}', String(member.guild.memberCount));
}

export function register(client: Client): void {
  client.on(Events.GuildMemberAdd, async (member) => {
    const cfg = getSetting(member.guild.id, 'welcome');
    if (!cfg) return;

    if (cfg.roleId) {
      try {
        const role = member.guild.roles.cache.get(cfg.roleId);
        if (role && !roleProblem(role)) await member.roles.add(role);
      } catch (err) {
        console.error('自動ロールの付与に失敗:', errMessage(err));
      }
    }

    try {
      const channel = await member.guild.channels.fetch(cfg.channelId);
      if (!channel?.isTextBased()) throw new Error('送信先がテキストチャンネルではありません');
      await channel.send({
        content: fill(cfg.message, member),
        allowedMentions: { users: [member.id] },
      });
    } catch (err) {
      console.error('ようこそメッセージの送信に失敗:', errMessage(err));
    }
  });

  client.on(Events.GuildMemberRemove, async (member) => {
    const cfg = getSetting(member.guild.id, 'welcome');
    if (!cfg?.leaveMessage) return;
    try {
      const channel = await member.guild.channels.fetch(cfg.channelId);
      if (!channel?.isTextBased()) throw new Error('送信先がテキストチャンネルではありません');
      await channel.send({
        content: fill(cfg.leaveMessage, member),
        allowedMentions: { parse: [] },
      });
    } catch (err) {
      console.error('退出メッセージの送信に失敗:', errMessage(err));
    }
  });
}
