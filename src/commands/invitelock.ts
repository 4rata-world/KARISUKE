import {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting, setSetting, type InviteLockConfig } from '../config.js';
import { errMessage } from '../utils.js';

const INVITE = PermissionFlagsBits.CreateInstantInvite;
const REASON = '招待の作成権限の切り替え（/invitelock）';
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const data = new SlashCommandBuilder()
  .setName('invitelock')
  .setDescription('管理者以外の、招待リンクの作成権限をまとめてオフ・オンにします')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand((s) => s
    .setName('lock')
    .setDescription('管理者以外の、招待の作成権限をオフにする')
    .addRoleOption((o) => o
      .setName('keep').setDescription('このロールだけは、オフにしない（任意）')))
  .addSubcommand((s) => s
    .setName('unlock')
    .setDescription('/invitelock lock で外した権限を、元に戻す'))
  .addSubcommand((s) => s.setName('status').setDescription('いまの状態を確認する'));

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guild = interaction.guild;
  const guildId = interaction.guildId;

  if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({ content: '⚠️ このコマンドは、サーバーの管理者だけが使えます。', flags });
  }

  const me = guild.members.me;
  const saved: InviteLockConfig = getSetting(guildId, 'inviteLock') ?? { roles: [], overwrites: [] };

  if (sub === 'status') {
    await interaction.deferReply({ flags });
    await guild.roles.fetch();
    const holders = guild.roles.cache.filter(
      (r) => r.permissions.has(INVITE) && !r.permissions.has(PermissionFlagsBits.Administrator)
    );
    const names = [...holders.values()].slice(0, 15).map((r) => (r.id === guild.id ? '@everyone' : r.name));
    return interaction.editReply([
      '🔒 **招待の作成権限**',
      holders.size > 0
        ? `・管理者以外で、招待を作れるロール（${holders.size}）: ${names.join('、')}${holders.size > 15 ? ' …' : ''}`
        : '・管理者以外で、招待を作れるロールはありません',
      `・元に戻せる記録: ロール ${saved.roles.length}件、チャンネルごとの設定 ${saved.overwrites.length}件`,
      '',
      '※ すでに作られた招待リンクは、このコマンドでは消えません。サーバー設定の「招待」から確認してください。',
    ].join('\n'));
  }

  // lock / unlock は、ロールの権限を書き換える
  if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    return interaction.reply({ content: '❌ Botに「ロールの管理」の権限がありません。', flags });
  }
  if (!me.permissions.has(INVITE)) {
    return interaction.reply({
      content: '❌ Botに「招待を作成」の権限がありません。Discordの決まりで、Botが持っていない権限は、ロールの設定から外したり付けたりできません。Botのロールに「招待を作成」を付けてから、もう一度実行してください。',
      flags,
    });
  }

  await interaction.deferReply({ flags });
  await guild.roles.fetch();

  if (sub === 'unlock') {
    let restoredRoles = 0;
    let restoredOverwrites = 0;
    let failed = 0;
    for (const id of saved.roles) {
      const role = guild.roles.cache.get(id);
      if (!role || !role.editable) {
        failed += role ? 1 : 0;
        continue;
      }
      try {
        await role.setPermissions(role.permissions.add(INVITE), REASON);
        restoredRoles += 1;
        await sleep(300);
      } catch (err) {
        console.error('ロールの権限を戻せませんでした:', errMessage(err));
        failed += 1;
      }
    }
    for (const o of saved.overwrites) {
      const channel = guild.channels.cache.get(o.channelId);
      if (!channel || channel.isThread()) continue;
      try {
        await channel.permissionOverwrites.edit(o.targetId, { CreateInstantInvite: true }, { reason: REASON });
        restoredOverwrites += 1;
        await sleep(300);
      } catch (err) {
        console.error('チャンネルの設定を戻せませんでした:', errMessage(err));
        failed += 1;
      }
    }
    setSetting(guildId, 'inviteLock', null);
    return interaction.editReply(
      `✅ 元に戻しました（ロール ${restoredRoles}件、チャンネルごとの設定 ${restoredOverwrites}件）。${failed > 0 ? `\n⚠️ ${failed}件は戻せませんでした（Botのロールの順番を確認してください）。` : ''}`
    );
  }

  // lock
  const keep = interaction.options.getRole('keep');
  const changedRoles: string[] = [];
  const failedRoles: string[] = [];
  let admins = 0;

  for (const role of guild.roles.cache.values()) {
    if (keep && role.id === keep.id) continue;
    if (role.permissions.has(PermissionFlagsBits.Administrator)) {
      admins += 1; // 管理者のロールは、そのまま
      continue;
    }
    if (!role.permissions.has(INVITE)) continue;
    if (!role.editable) {
      failedRoles.push(role.id === guild.id ? '@everyone' : role.name);
      continue;
    }
    try {
      await role.setPermissions(role.permissions.remove(INVITE), REASON);
      changedRoles.push(role.id);
      await sleep(300);
    } catch (err) {
      console.error('ロールの権限を外せませんでした:', errMessage(err));
      failedRoles.push(role.name);
    }
  }

  // チャンネルごとに「招待の作成を許可」している設定も、ふつうの状態に戻す
  const changedOverwrites: InviteLockConfig['overwrites'] = [];
  let overwriteFailed = 0;
  for (const channel of guild.channels.cache.values()) {
    if (channel.isThread()) continue;
    for (const overwrite of channel.permissionOverwrites.cache.values()) {
      if (!overwrite.allow.has(INVITE)) continue;
      const role = guild.roles.cache.get(overwrite.id);
      if (role && (role.permissions.has(PermissionFlagsBits.Administrator) || (keep && role.id === keep.id))) continue;
      try {
        await channel.permissionOverwrites.edit(overwrite.id, { CreateInstantInvite: null }, { reason: REASON });
        changedOverwrites.push({ channelId: channel.id, targetId: overwrite.id });
        await sleep(300);
      } catch (err) {
        console.error('チャンネルの設定を変えられませんでした:', errMessage(err));
        overwriteFailed += 1;
      }
    }
  }

  // 解除のときに戻せるよう、変えたものを記録する（前回の分も残す）
  setSetting(guildId, 'inviteLock', {
    roles: [...new Set([...saved.roles, ...changedRoles])],
    overwrites: [
      ...saved.overwrites,
      ...changedOverwrites.filter((n) => !saved.overwrites.some((o) => o.channelId === n.channelId && o.targetId === n.targetId)),
    ],
  });

  const lines = [
    `✅ 招待の作成権限を、ロール ${changedRoles.length}件、チャンネルごとの設定 ${changedOverwrites.length}件でオフにしました。`,
    `管理者のロール（${admins}件）${keep ? `と、${keep.name}` : ''}は、そのままです。`,
  ];
  if (failedRoles.length > 0) {
    lines.push(`⚠️ 外せなかったロール: ${failedRoles.slice(0, 10).join('、')}（Botのロールより上にあるか、Botや連携サービス用のロールです）`);
  }
  if (overwriteFailed > 0) lines.push(`⚠️ 変えられなかったチャンネルの設定が ${overwriteFailed}件あります。`);
  lines.push('すでに作られた招待リンクは、消えません。サーバー設定の「招待」から確認してください。元に戻すときは `/invitelock unlock` です。');
  return interaction.editReply(lines.join('\n'));
}
