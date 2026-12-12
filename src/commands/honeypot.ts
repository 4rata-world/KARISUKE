import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting, setSetting, type HoneypotConfig } from '../config.js';
import { has as isGlobalChat } from '../registry.js';
import { getChannel as getCounting } from '../counting-store.js';

export const data = new SlashCommandBuilder()
  .setName('honeypot')
  .setDescription('書き込むと、すぐにBANされるチャンネル（宣伝・詐欺Bot対策）')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s
    .setName('add')
    .setDescription('チャンネルを、わなにする')
    .addChannelOption((o) => o
      .setName('channel').setDescription('わなにするチャンネル')
      .addChannelTypes(ChannelType.GuildText).setRequired(true))
    .addStringOption((o) => o
      .setName('action').setDescription('書き込んだ人への対応（初期値: BAN）')
      .addChoices(
        { name: 'BAN', value: 'ban' },
        { name: 'キック', value: 'kick' },
        { name: 'タイムアウト', value: 'timeout' }
      ))
    .addIntegerOption((o) => o
      .setName('purge').setDescription('BANのとき、その人の過去の投稿も消す（初期値: 1時間ぶん）')
      .addChoices(
        { name: '消さない', value: 0 },
        { name: '1時間ぶん', value: 3600 },
        { name: '1日ぶん', value: 86400 },
        { name: '7日ぶん', value: 604800 }
      )))
  .addSubcommand((s) => s
    .setName('remove')
    .setDescription('チャンネルを、わなから外す')
    .addChannelOption((o) => o
      .setName('channel').setDescription('外すチャンネル').addChannelTypes(ChannelType.GuildText).setRequired(true)))
  .addSubcommand((s) => s.setName('list').setDescription('いまの設定を表示'));

const LABEL = { ban: 'BAN', kick: 'キック', timeout: 'タイムアウト' } as const;

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;
  const cfg: HoneypotConfig = getSetting(guildId, 'honeypot') ?? { channels: [], action: 'ban', purgeSeconds: 3600 };

  if (sub === 'list') {
    return interaction.reply({
      content: cfg.channels.length === 0
        ? 'わなのチャンネルは、まだありません。`/honeypot add` で追加できます。'
        : [
            '🍯 **ハニーポット**',
            `・チャンネル: ${cfg.channels.map((id) => `<#${id}>`).join(' ')}`,
            `・書き込んだ人への対応: ${LABEL[cfg.action]}`,
            cfg.action === 'ban' ? `・BANのとき消す、過去の投稿: ${cfg.purgeSeconds === 0 ? 'なし' : `${cfg.purgeSeconds / 3600}時間ぶん`}` : '',
            '・管理系の権限をもつ人と、オーナーは、対象外です',
          ].filter(Boolean).join('\n'),
      flags,
    });
  }

  const channel = interaction.options.getChannel('channel', true, [ChannelType.GuildText]);

  if (sub === 'remove') {
    if (!cfg.channels.includes(channel.id)) {
      return interaction.reply({ content: '⚠️ そのチャンネルは、わなになっていません。', flags });
    }
    cfg.channels = cfg.channels.filter((id) => id !== channel.id);
    setSetting(guildId, 'honeypot', cfg);
    return interaction.reply({ content: `✅ <#${channel.id}> を、わなから外しました。`, flags });
  }

  // add
  const action = (interaction.options.getString('action') ?? (cfg.channels.length > 0 ? cfg.action : 'ban')) as HoneypotConfig['action'];
  const purge = interaction.options.getInteger('purge') ?? cfg.purgeSeconds;

  // 普通に使っているチャンネルを、うっかりわなにしないための確認
  const inUse = isGlobalChat(channel.id)
    ? '翻訳チャット（`/global-join`）に使っているチャンネル'
    : getCounting(channel.id)
      ? 'カウントゲームのチャンネル'
      : getSetting(guildId, 'playlist')?.channelIds.includes(channel.id)
        ? 'プレイリストの自動まとめに使っているチャンネル'
        : null;
  if (inUse) {
    return interaction.reply({ content: `⚠️ <#${channel.id}> は、${inUse}です。わなには使えません。`, flags });
  }
  if (cfg.channels.includes(channel.id)) {
    return interaction.reply({ content: '⚠️ そのチャンネルは、すでにわなになっています。', flags });
  }

  const need = {
    ban: [PermissionFlagsBits.BanMembers, 'メンバーをBAN'],
    kick: [PermissionFlagsBits.KickMembers, 'メンバーをキック'],
    timeout: [PermissionFlagsBits.ModerateMembers, 'メンバーをタイムアウト'],
  } as const;
  const [bit, label] = need[action];
  const me = interaction.guild.members.me;
  if (!interaction.memberPermissions.has(bit)) {
    return interaction.reply({ content: `⚠️ この設定には、あなたに「${label}」の権限が必要です。`, flags });
  }
  if (!me?.permissions.has(bit) || !me.permissions.has(PermissionFlagsBits.ManageMessages)) {
    return interaction.reply({ content: `❌ Botに「${label}」と「メッセージの管理」の権限が必要です。`, flags });
  }
  if (!channel.permissionsFor(me)?.has(['ViewChannel', 'SendMessages'])) {
    return interaction.reply({ content: '❌ Botが、そのチャンネルを見たり、書き込んだりできません。', flags });
  }

  cfg.channels.push(channel.id);
  cfg.action = action;
  cfg.purgeSeconds = purge;
  setSetting(guildId, 'honeypot', cfg);

  // うっかり書き込む人を減らすため、チャンネルに注意書きを出す
  await channel
    .send(`⚠️ **このチャンネルに書き込むと、自動で${LABEL[action]}されます。書き込まないでください。**\n（宣伝や詐欺のBotを見つけるための、わなのチャンネルです）`)
    .catch(() => {});

  return interaction.reply({
    content: [
      `✅ <#${channel.id}> を、わなにしました（対応: ${LABEL[action]}）。`,
      '・誰でも書き込める状態にしておいてください。書き込めないと、わなになりません。',
      '・チャンネルの名前は、「⚠️書き込み禁止」のように、はっきり分かるものにするのがおすすめです。',
      '・間違えて対応された人は、`/mod unban` で戻せます。',
      !getSetting(guildId, 'logChannel') ? '・⚠️ ログのチャンネルが未設定です。`/modlog` で設定してください。' : '',
    ].filter(Boolean).join('\n'),
    flags,
  });
}
