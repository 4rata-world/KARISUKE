// 荒らし対策: 参加して間もない人（信頼されていない人）が、画像・ファイル・リンクを貼ったら、すぐに消して対応する
// ※ Botは画像をダウンロードも保存もしません。消すだけです。ログにも、画像やリンクの中身は載せません
import { Events, EmbedBuilder, PermissionFlagsBits, type Client, type GuildMember, type Message } from 'discord.js';
import { getSetting, type GuardConfig } from '../config.js';
import { sendLog } from './logs.js';
import { errMessage } from '../utils.js';

const URL_RE = /https?:\/\/[^\s<>]+/gi; // 全部のリンクを取り出す用
const HAS_URL_RE = /https?:\/\/[^\s<>]+/i; // リンクがあるかを調べる用（g を付けると、続けて使ったときに結果がずれる）

// 参加して間もない人でも貼れるリンクのサイト（初期の一覧）
export const DEFAULT_ALLOWED_DOMAINS = [
  'open.spotify.com',
  'spotify.link',
  'youtube.com',
  'youtu.be',
];

// 画像の置き場になっているサイトは、設定に入っていても許可しない
const NEVER_ALLOW = ['discordapp.com', 'discordapp.net'];

const hostMatches = (host: string, domain: string): boolean =>
  host === domain || host.endsWith(`.${domain}`);

// メッセージ内のリンクが、すべて許可されたサイトか（1つでも違えば false）
export function linksAllowed(content: string, allowed: string[]): boolean {
  const domains = allowed.filter((d) => !NEVER_ALLOW.some((n) => hostMatches(d, n)));
  for (const raw of content.match(URL_RE) ?? []) {
    let host: string;
    try {
      host = new URL(raw).hostname.toLowerCase();
    } catch {
      return false; // 読み取れないリンクは、許可しない
    }
    if (!domains.some((d) => hostMatches(host, d))) return false;
  }
  return true;
}
const TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000; // タイムアウトの最大（28日）
const acting = new Set<string>();             // 同じ人に何度も対応しないため

// 管理系の権限をもつ人、信頼ロールをもつ人、参加から十分に時間がたった人は、信頼する
export function isTrusted(member: GuildMember, cfg: GuardConfig): boolean {
  if (member.id === member.guild.ownerId) return true;
  if (
    member.permissions.any([
      PermissionFlagsBits.Administrator,
      PermissionFlagsBits.ManageGuild,
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.BanMembers,
    ])
  ) {
    return true;
  }
  if (cfg.trustedRoleId && member.roles.cache.has(cfg.trustedRoleId)) return true;
  if (member.joinedTimestamp === null) return true; // 参加日時が分からないときは、誤って対応しないよう信頼する
  return Date.now() - member.joinedTimestamp >= cfg.trustHours * 60 * 60 * 1000;
}

const ACTION_LABEL: Record<GuardConfig['action'], string> = {
  delete: '削除のみ',
  timeout: '削除＋タイムアウト',
  kick: '削除＋キック',
  ban: '削除＋BAN',
};

async function inspect(message: Message): Promise<void> {
  if (!message.inGuild() || message.author.bot || message.webhookId) return;
  const cfg = getSetting(message.guildId, 'guard');
  if (!cfg?.enabled) return;

  const files = message.attachments.size;
  const hasLink =
    cfg.blockLinks &&
    HAS_URL_RE.test(message.content) &&
    !linksAllowed(message.content, cfg.allowedDomains ?? DEFAULT_ALLOWED_DOMAINS);
  if (files === 0 && !hasLink) return;

  const member = message.member;
  if (!member || isTrusted(member, cfg)) return;

  // 1. まず消す（いちばん急ぐこと）
  if (message.deletable) {
    await message.delete().catch((err) => console.error('メッセージの削除に失敗:', errMessage(err)));
  }

  // 2. 対応は、同じ人に1回だけ
  const key = `${message.guildId}:${member.id}`;
  if (acting.has(key)) return;
  acting.add(key);
  setTimeout(() => acting.delete(key), 60_000);

  const reason = '参加して間もない人による、画像・ファイル・リンクの投稿';
  let result: string = ACTION_LABEL[cfg.action];
  let color = 0xfee75c;
  try {
    if (cfg.action === 'ban') {
      if (!member.bannable) throw new Error('BANできません（Botの権限、またはロールの順番を確認してください）');
      await member.ban({ reason, deleteMessageSeconds: 10 * 60 });
      color = 0xed4245;
    } else if (cfg.action === 'kick') {
      if (!member.kickable) throw new Error('キックできません（Botの権限、またはロールの順番を確認してください）');
      await member.kick(reason);
      color = 0xed4245;
    } else {
      // 削除だけ・タイムアウトの人には、理由をDMで伝える（DMを受け取らない人には届かない）
      await member
        .send('このサーバーでは、参加して間もない方の画像・ファイル・リンクの投稿を制限しています。しばらくしてから、もう一度投稿してください。')
        .catch(() => {});
      if (cfg.action === 'timeout') {
        if (!member.moderatable) throw new Error('タイムアウトできません（Botの権限、またはロールの順番を確認してください）');
        await member.timeout(TIMEOUT_MS, reason);
        color = 0xf0b232;
      }
    }
  } catch (err) {
    result = `${ACTION_LABEL[cfg.action]}（失敗: ${errMessage(err)}）`;
    color = 0xed4245;
  }

  const hours = member.joinedTimestamp
    ? Math.max(0, Math.round((Date.now() - member.joinedTimestamp) / 3_600_000))
    : null;
  const what = [files > 0 ? `ファイル${files}個` : '', hasLink ? 'リンク' : ''].filter(Boolean).join('・');
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle('🛡️ 荒らし対策: 投稿を削除しました')
    .addFields(
      { name: 'ユーザー', value: `${member} (${member.user.tag})` },
      { name: 'チャンネル', value: `<#${message.channelId}>`, inline: true },
      { name: '内容', value: `${what}（中身は記録していません）`, inline: true },
      { name: '参加からの時間', value: hours === null ? '不明' : `${hours}時間`, inline: true },
      { name: '対応', value: result }
    )
    .setTimestamp();
  await sendLog(message.guild, embed);
}

export function register(client: Client): void {
  const run = (promise: Promise<void>): void => {
    promise.catch((err) => console.error('荒らし対策の処理に失敗:', errMessage(err)));
  };
  client.on(Events.MessageCreate, (message) => run(inspect(message)));
  // あとから編集で、リンクを足された場合
  client.on(Events.MessageUpdate, (_old, updated) => {
    if (!updated.partial) run(inspect(updated));
  });
}
