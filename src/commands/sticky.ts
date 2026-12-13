import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting, setSetting } from '../config.js';
import { refreshStickyIndex } from '../sticky.js';
import { errMessage } from '../utils.js';

const channelOption = (o: import('discord.js').SlashCommandChannelOption) =>
  o.setName('channel').setDescription('対象のチャンネル（省略するとここ）')
    .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);

export const data = new SlashCommandBuilder()
  .setName('sticky')
  .setDescription('いつも、チャンネルのいちばん下に出る、固定メッセージ（埋め込み）')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s
    .setName('set')
    .setDescription('固定メッセージを設定・書き換える（入力画面が開きます）')
    .addChannelOption(channelOption))
  .addSubcommand((s) => s
    .setName('remove')
    .setDescription('固定メッセージをやめる')
    .addChannelOption(channelOption))
  .addSubcommand((s) => s.setName('list').setDescription('固定メッセージがあるチャンネルの一覧'));

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;
  const all = getSetting(guildId, 'sticky') ?? {};

  if (sub === 'list') {
    const rows = Object.entries(all).map(([id, e]) => {
      const preview = (e.title ?? e.description).replace(/\s+/g, ' ').slice(0, 40);
      return `・<#${id}>: ${preview}`;
    });
    return interaction.reply({
      content: rows.length > 0 ? `📌 **固定メッセージ**\n${rows.join('\n')}`.slice(0, 2000) : '固定メッセージは、まだありません。`/sticky set` で作れます。',
      flags,
    });
  }

  const channel =
    interaction.options.getChannel('channel', false, [ChannelType.GuildText, ChannelType.GuildAnnouncement]) ??
    interaction.channel;
  if (!channel) return interaction.reply({ content: '⚠️ チャンネルを取得できませんでした。', flags });

  if (sub === 'remove') {
    const entry = all[channel.id];
    if (!entry) return interaction.reply({ content: '⚠️ このチャンネルには、固定メッセージがありません。', flags });
    try {
      if (entry.messageId && 'messages' in channel) {
        await channel.messages.delete(entry.messageId).catch(() => {});
      }
    } catch (err) {
      console.error('固定メッセージの削除に失敗:', errMessage(err));
    }
    delete all[channel.id];
    setSetting(guildId, 'sticky', Object.keys(all).length > 0 ? all : null);
    refreshStickyIndex();
    return interaction.reply({ content: `✅ <#${channel.id}> の固定メッセージをやめました。`, flags });
  }

  // set: 入力画面（モーダル）を開く。すでにあるときは、いまの内容を入れた状態で開く
  const me = interaction.guild.members.me;
  if (!me || !channel.permissionsFor(me)?.has(['ViewChannel', 'SendMessages', 'EmbedLinks'])) {
    return interaction.reply({
      content: '❌ Botがそのチャンネルに送信できません（表示・メッセージ送信・埋め込みリンクの権限を確認してください）。',
      flags,
    });
  }
  const current = all[channel.id];

  const title = new TextInputBuilder()
    .setCustomId('title').setLabel('タイトル（省略できます）')
    .setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(256);
  const description = new TextInputBuilder()
    .setCustomId('description').setLabel('本文')
    .setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000);
  const color = new TextInputBuilder()
    .setCustomId('color').setLabel('色（省略できます。例: #FF8800）')
    .setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(7);
  if (current?.title) title.setValue(current.title);
  if (current) description.setValue(current.description);
  if (current?.color !== null && current?.color !== undefined) {
    color.setValue(`#${current.color.toString(16).padStart(6, '0')}`);
  }

  const modal = new ModalBuilder()
    .setCustomId(`sticky:${channel.id}`)
    .setTitle('固定メッセージ')
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(title),
      new ActionRowBuilder<TextInputBuilder>().addComponents(description),
      new ActionRowBuilder<TextInputBuilder>().addComponents(color)
    );
  return interaction.showModal(modal);
}
