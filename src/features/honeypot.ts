// ハニーポット: 指定したチャンネルに書き込んだ人を、すぐにBAN（またはキック・タイムアウト）する
// 宣伝・詐欺のBotは、見えるチャンネルに手当たりしだいに書き込むので、そこにわなを置く考え方です
// ※ ログには、投稿の中身は載せません
import { Events, EmbedBuilder, type Client } from 'discord.js';
import { getSetting } from '../config.js';
import { isStaff } from '../staff.js';
import { sendLog } from './logs.js';
import { errMessage } from '../utils.js';

const TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000;
const acting = new Set<string>(); // 続けて書き込まれても、対応は1回だけにする

const ACTION_LABEL = { ban: 'BAN', kick: 'キック', timeout: 'タイムアウト' } as const;

export function register(client: Client): void {
  client.on(Events.MessageCreate, async (message) => {
    try {
      if (!message.inGuild() || message.author.bot || message.webhookId) return;
      const cfg = getSetting(message.guildId, 'honeypot');
      if (!cfg || cfg.channels.length === 0) return;

      // スレッドは、親のチャンネルで判定する
      const channelId = message.channel.isThread() ? message.channel.parentId : message.channelId;
      if (!channelId || !cfg.channels.includes(channelId)) return;

      const member =
        message.member ?? (await message.guild.members.fetch(message.author.id).catch(() => null));
      if (!member || isStaff(member)) return;

      // 1. まず消す
      if (message.deletable) {
        await message.delete().catch((err) => console.error('メッセージの削除に失敗:', errMessage(err)));
      }

      // 2. 対応は、同じ人に1回だけ
      const key = `${message.guildId}:${member.id}`;
      if (acting.has(key)) return;
      acting.add(key);
      setTimeout(() => acting.delete(key), 60_000);

      const reason = 'ハニーポットのチャンネルへの書き込み';
      let result: string = ACTION_LABEL[cfg.action];
      let color = 0xed4245;
      try {
        // 先にDMで理由を伝える（BANしたあとは送れない。DMを受け取らない人には届かない）
        await member
          .send(`「${message.guild.name}」の、書き込むと自動で対応されるチャンネルに、書き込みがありました。誤りだった場合は、サーバーの管理者に連絡してください。`)
          .catch(() => {});

        if (cfg.action === 'ban') {
          if (!member.bannable) throw new Error('BANできません（Botの権限、またはロールの順番を確認してください）');
          await member.ban({
            reason,
            ...(cfg.purgeSeconds > 0 ? { deleteMessageSeconds: cfg.purgeSeconds } : {}),
          });
        } else if (cfg.action === 'kick') {
          if (!member.kickable) throw new Error('キックできません（Botの権限、またはロールの順番を確認してください）');
          await member.kick(reason);
        } else {
          if (!member.moderatable) throw new Error('タイムアウトできません（Botの権限、またはロールの順番を確認してください）');
          await member.timeout(TIMEOUT_MS, reason);
          color = 0xf0b232;
        }
      } catch (err) {
        result = `${ACTION_LABEL[cfg.action]}（失敗: ${errMessage(err)}）`;
      }

      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle('🍯 ハニーポットに書き込みがありました')
        .addFields(
          { name: 'ユーザー', value: `${member} (${member.user.tag})` },
          { name: 'チャンネル', value: `<#${channelId}>`, inline: true },
          { name: '内容', value: '記録していません', inline: true },
          { name: '対応', value: result }
        )
        .setTimestamp();
      await sendLog(message.guild, embed);
    } catch (err) {
      console.error('ハニーポットの処理に失敗:', errMessage(err));
    }
  });
}
