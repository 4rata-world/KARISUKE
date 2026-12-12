import {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting, setSetting, type GuardConfig } from '../config.js';
import { DEFAULT_ALLOWED_DOMAINS } from '../features/guard.js';

export const data = new SlashCommandBuilder()
  .setName('guard')
  .setDescription('荒らし対策（参加して間もない人の、画像・ファイル・リンクの投稿を制限）')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s.setName('enable').setDescription('対策を始める'))
  .addSubcommand((s) => s.setName('disable').setDescription('対策をやめる'))
  .addSubcommand((s) => s.setName('status').setDescription('いまの設定を表示'))
  .addSubcommand((s) => s
    .setName('action')
    .setDescription('消したあとの対応を決める')
    .addStringOption((o) => o
      .setName('type').setDescription('対応').setRequired(true)
      .addChoices(
        { name: '削除だけ', value: 'delete' },
        { name: '削除＋タイムアウト（初期設定）', value: 'timeout' },
        { name: '削除＋キック', value: 'kick' },
        { name: '削除＋BAN', value: 'ban' }
      )))
  .addSubcommand((s) => s
    .setName('hours')
    .setDescription('参加してから、何時間たてば画像やリンクを貼れるか')
    .addIntegerOption((o) => o
      .setName('hours').setDescription('時間（初期値: 72）').setRequired(true).setMinValue(1).setMaxValue(720)))
  .addSubcommand((s) => s
    .setName('trustedrole')
    .setDescription('このロールをもつ人は、いつでも貼れる（省略すると解除）')
    .addRoleOption((o) => o.setName('role').setDescription('信頼するロール')))
  .addSubcommand((s) => s
    .setName('domain')
    .setDescription('参加して間もない人でも貼れるリンクのサイトを、追加・外す・一覧')
    .addStringOption((o) => o
      .setName('action').setDescription('操作').setRequired(true)
      .addChoices(
        { name: '追加', value: 'add' },
        { name: '外す', value: 'remove' },
        { name: '一覧', value: 'list' }
      ))
    .addStringOption((o) => o.setName('domain').setDescription('サイトのドメイン（例: soundcloud.com）')))
  .addSubcommand((s) => s
    .setName('links')
    .setDescription('リンクも対象にするか')
    .addBooleanOption((o) => o.setName('block').setDescription('対象にする（初期値: する）').setRequired(true)));

const defaults = (): GuardConfig => ({
  enabled: false,
  action: 'timeout',
  trustHours: 72,
  trustedRoleId: null,
  blockLinks: true,
  allowedDomains: [...DEFAULT_ALLOWED_DOMAINS],
});

const ACTION_LABEL: Record<GuardConfig['action'], string> = {
  delete: '削除だけ',
  timeout: '削除＋タイムアウト',
  kick: '削除＋キック',
  ban: '削除＋BAN',
};

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;
  const cfg = getSetting(guildId, 'guard') ?? defaults();
  const me = interaction.guild.members.me;

  if (sub === 'enable') {
    cfg.enabled = true;
    setSetting(guildId, 'guard', cfg);
    const lines = [
      '✅ 荒らし対策を始めました。',
      `参加から${cfg.trustHours}時間たっていない人（信頼ロールのない人）が、画像・ファイル${cfg.blockLinks ? '・リンク' : ''}を貼ると、すぐに消して「${ACTION_LABEL[cfg.action]}」します。`,
    ];
    if (!me?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      lines.push('❌ Botに「メッセージの管理」の権限がありません。投稿を消せません。');
    }
    if (!getSetting(guildId, 'logChannel')) {
      lines.push('⚠️ ログのチャンネルが未設定です。`/modlog` で設定すると、対応の記録が届きます。');
    }
    return interaction.reply({ content: lines.join('\n'), flags });
  }

  if (sub === 'disable') {
    cfg.enabled = false;
    setSetting(guildId, 'guard', cfg);
    return interaction.reply({ content: '✅ 荒らし対策をやめました。', flags });
  }

  if (sub === 'action') {
    const type = interaction.options.getString('type', true) as GuardConfig['action'];
    const need: Partial<Record<GuardConfig['action'], [bigint, string]>> = {
      timeout: [PermissionFlagsBits.ModerateMembers, 'メンバーをタイムアウト'],
      kick: [PermissionFlagsBits.KickMembers, 'メンバーをキック'],
      ban: [PermissionFlagsBits.BanMembers, 'メンバーをBAN'],
    };
    const required = need[type];
    if (required) {
      if (!interaction.memberPermissions.has(required[0])) {
        return interaction.reply({ content: `⚠️ この設定には、あなたに「${required[1]}」の権限が必要です。`, flags });
      }
      if (!me?.permissions.has(required[0])) {
        return interaction.reply({ content: `❌ Botに「${required[1]}」の権限がありません。`, flags });
      }
    }
    cfg.action = type;
    setSetting(guildId, 'guard', cfg);
    return interaction.reply({ content: `✅ 対応を「${ACTION_LABEL[type]}」にしました。`, flags });
  }

  if (sub === 'hours') {
    cfg.trustHours = interaction.options.getInteger('hours', true);
    setSetting(guildId, 'guard', cfg);
    return interaction.reply({ content: `✅ 参加から${cfg.trustHours}時間たつまで、画像・ファイル・リンクは貼れません。`, flags });
  }

  if (sub === 'trustedrole') {
    const role = interaction.options.getRole('role');
    cfg.trustedRoleId = role?.id ?? null;
    setSetting(guildId, 'guard', cfg);
    return interaction.reply({
      content: role ? `✅ ${role} をもつ人は、いつでも貼れるようにしました。` : '✅ 信頼するロールの設定を解除しました。',
      flags,
    });
  }

  if (sub === 'domain') {
    const action = interaction.options.getString('action', true);
    const allowed = cfg.allowedDomains ?? [...DEFAULT_ALLOWED_DOMAINS];

    if (action === 'list') {
      return interaction.reply({
        content: `参加して間もない人でも貼れるリンクのサイト:\n${allowed.map((d) => `・${d}`).join('\n') || 'なし'}`,
        flags,
      });
    }

    // 「https://www.example.com/path」のように入力されても、ドメインだけを取り出す
    const raw = (interaction.options.getString('domain') ?? '').trim().toLowerCase();
    const domain = raw.replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0];
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) {
      return interaction.reply({ content: '⚠️ ドメインを入力してください（例: soundcloud.com）。', flags });
    }

    if (action === 'add') {
      if (domain === 'discordapp.com' || domain.endsWith('.discordapp.com') || domain === 'discordapp.net' || domain.endsWith('.discordapp.net')) {
        return interaction.reply({ content: '⚠️ DiscordのCDNは、画像の置き場なので、許可できません。', flags });
      }
      if (allowed.includes(domain)) {
        return interaction.reply({ content: '⚠️ すでに入っています。', flags });
      }
      cfg.allowedDomains = [...allowed, domain];
      setSetting(guildId, 'guard', cfg);
      return interaction.reply({
        content: `✅ ${domain} のリンクは、参加して間もない人でも貼れるようにしました。画像の置き場になっているサイトは、入れないでください。`,
        flags,
      });
    }

    if (!allowed.includes(domain)) {
      return interaction.reply({ content: '⚠️ その入力は、一覧にありません。', flags });
    }
    cfg.allowedDomains = allowed.filter((d) => d !== domain);
    setSetting(guildId, 'guard', cfg);
    return interaction.reply({ content: `✅ ${domain} を外しました。`, flags });
  }

  if (sub === 'links') {
    cfg.blockLinks = interaction.options.getBoolean('block', true);
    setSetting(guildId, 'guard', cfg);
    return interaction.reply({ content: `✅ リンクを対象に${cfg.blockLinks ? 'しました' : 'しないようにしました'}。`, flags });
  }

  // status
  const perm = (bit: bigint) => (me?.permissions.has(bit) ? '✅' : '❌');
  return interaction.reply({
    content: [
      `🛡️ **荒らし対策** ${cfg.enabled ? '（動いています）' : '（止まっています）'}`,
      `・対応: ${ACTION_LABEL[cfg.action]}`,
      `・参加から${cfg.trustHours}時間たつまで、画像・ファイル${cfg.blockLinks ? '・リンク' : ''}を貼れない`,
      `・貼れるリンクのサイト: ${(cfg.allowedDomains ?? [...DEFAULT_ALLOWED_DOMAINS]).join('、') || 'なし'}`,
      `・信頼するロール: ${cfg.trustedRoleId ? `<@&${cfg.trustedRoleId}>` : 'なし'}`,
      `・ログの送り先: ${getSetting(guildId, 'logChannel') ? `<#${getSetting(guildId, 'logChannel')}>` : '未設定（`/modlog`）'}`,
      `・Botの権限: メッセージの管理 ${perm(PermissionFlagsBits.ManageMessages)} / タイムアウト ${perm(PermissionFlagsBits.ModerateMembers)} / キック ${perm(PermissionFlagsBits.KickMembers)} / BAN ${perm(PermissionFlagsBits.BanMembers)}`,
      '',
      '管理系の権限をもつ人と、サーバーのオーナーは、対象外です。',
    ].join('\n'),
    flags,
  });
}
