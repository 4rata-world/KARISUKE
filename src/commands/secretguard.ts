import {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting, setSetting } from '../config.js';
import { SECRET_KINDS } from '../secrets.js';

export const data = new SlashCommandBuilder()
  .setName('secretguard')
  .setDescription('トークンやパスワードのような文字列が貼られたら、すぐに消す')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s.setName('enable').setDescription('始める'))
  .addSubcommand((s) => s.setName('disable').setDescription('やめる'))
  .addSubcommand((s) => s.setName('status').setDescription('いまの状態と、検知できるものを表示'));

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;
  const enabled = getSetting(guildId, 'secretguard')?.enabled ?? false;

  if (sub === 'enable' || sub === 'disable') {
    setSetting(guildId, 'secretguard', { enabled: sub === 'enable' });
    if (sub === 'disable') return interaction.reply({ content: '✅ トークンガードをやめました。', flags });

    const lines = ['✅ トークンガードを始めました。'];
    if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      lines.push('❌ Botに「メッセージの管理」の権限がありません。メッセージを消せません。');
    }
    if (!getSetting(guildId, 'logChannel')) {
      lines.push('⚠️ ログのチャンネルが未設定です。`/modlog` で設定すると、検知の記録が届きます。');
    }
    return interaction.reply({ content: lines.join('\n'), flags });
  }

  return interaction.reply({
    content: [
      `🔑 **トークンガード** ${enabled ? '（動いています）' : '（止まっています）'}`,
      `・検知できるもの: ${SECRET_KINDS.join('、')}`,
      `・ログの送り先: ${getSetting(guildId, 'logChannel') ? `<#${getSetting(guildId, 'logChannel')}>` : '未設定（`/modlog`）'}`,
      '',
      '見つけると、メッセージをすぐに消して、本人にDMで知らせます。ログには、種類だけを出し、**文字列そのものは記録しません**。',
      '管理者が貼ったものも、対象です。',
    ].join('\n'),
    flags,
  });
}
