// サーバータグ: メンバーが表示している「サーバータグ」から、どのサーバーのタグかを調べる
// ※ 分かるのは「表示しているタグ」だけです。タグを表示していない人は、そのサーバーにいても分かりません
import { EmbedBuilder, PermissionFlagsBits, type GuildMember, type User } from 'discord.js';
import { getSetting, type ServerTagConfig } from './config.js';
import { sendLog } from './features/logs.js';
import { errMessage } from './utils.js';

interface PrimaryGuild {
  identityGuildId: string | null;
  identityEnabled: boolean | null;
  tag: string | null;
}

// ユーザーが表示しているサーバータグ（discord.js の版によって名前が違っても読めるようにしている）
export function getPrimaryGuild(user: User): PrimaryGuild | null {
  const raw = user as unknown as {
    primaryGuild?: PrimaryGuild | null;
    primary_guild?: {
      identity_guild_id?: string | null;
      identity_enabled?: boolean | null;
      tag?: string | null;
    } | null;
  };
  if (raw.primaryGuild) return raw.primaryGuild;
  if (raw.primary_guild) {
    return {
      identityGuildId: raw.primary_guild.identity_guild_id ?? null,
      identityEnabled: raw.primary_guild.identity_enabled ?? null,
      tag: raw.primary_guild.tag ?? null,
    };
  }
  return null;
}

export interface TagHit {
  tag: string;
  serverId: string;
  serverName: string;
}

// 対象のサーバーのタグを表示していたら、その情報を返す
export function matchTag(user: User, cfg: ServerTagConfig): TagHit | null {
  const pg = getPrimaryGuild(user);
  if (!pg?.identityGuildId || pg.identityEnabled === false || !pg.tag) return null;
  const server = cfg.servers.find((s) => s.id === pg.identityGuildId);
  return server ? { tag: pg.tag, serverId: server.id, serverName: server.name } : null;
}

// オーナーや、管理系の権限をもつ人は、対象にしない
export function isExempt(member: GuildMember): boolean {
  return (
    member.id === member.guild.ownerId ||
    member.permissions.any([
      PermissionFlagsBits.Administrator,
      PermissionFlagsBits.ManageGuild,
      PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.BanMembers,
    ])
  );
}

export type Action = 'none' | 'skipped' | 'notified' | 'kicked' | 'failed';

const NOTICE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const lastNotified = new Map<string, number>(); // 同じ人を何度も通知しないため

const DM_TEXT =
  'このサーバーでは、特定のサーバーのタグを表示している方は参加できません。タグを外してから、もう一度参加してください。';

// 1人をチェックして、必要なら通知・キックする
// forceKick が true のときは、サーバーの設定に関係なくキックする（一括チェック用）
export async function checkMember(
  member: GuildMember,
  place: string,
  forceKick = false
): Promise<Action> {
  if (member.user.bot) return 'none';
  // タグを表示していない人が大半なので、まずここで素早く除く
  if (!getPrimaryGuild(member.user)?.identityGuildId) return 'none';

  const cfg = getSetting(member.guild.id, 'servertag');
  if (!cfg || cfg.servers.length === 0) return 'none';
  const hit = matchTag(member.user, cfg);
  if (!hit) return 'none';
  if (isExempt(member)) return 'skipped';

  const log = async (action: string, color: number): Promise<void> => {
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle('🏷️ サーバータグを検知しました')
      .addFields(
        { name: 'ユーザー', value: `${member} (${member.user.tag})` },
        { name: 'タグ', value: `[${hit.tag}] ${hit.serverName}（${hit.serverId}）` },
        { name: '検知した場面', value: place, inline: true },
        { name: '対応', value: action, inline: true }
      )
      .setTimestamp();
    await sendLog(member.guild, embed);
  };

  try {
    if (!forceKick && cfg.mode === 'notify') {
      const key = `${member.guild.id}:${member.id}`;
      const last = lastNotified.get(key);
      if (last && Date.now() - last < NOTICE_COOLDOWN_MS) return 'notified';
      lastNotified.set(key, Date.now());
      await log('通知のみ（キックはしていません）', 0xfee75c);
      return 'notified';
    }

    if (!member.kickable) {
      await log('キックできませんでした（Botの権限、またはロールの順番を確認してください）', 0xed4245);
      return 'failed';
    }
    await member.send(DM_TEXT).catch(() => {}); // DMを受け取らない人には届かない
    await member.kick(`サーバータグ: [${hit.tag}] ${hit.serverName}`.slice(0, 500));
    await log('キックしました', 0xed4245);
    return 'kicked';
  } catch (err) {
    console.error('サーバータグの対応に失敗:', errMessage(err));
    return 'failed';
  }
}
