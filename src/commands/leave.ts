import {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { remove, get } from '../registry.js';
import { errMessage } from '../utils.js';

export const data = new SlashCommandBuilder()
  .setName('global-leave')
  .setDescription('このチャンネルをグローバルチャットから退出させます')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels);

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const channel = interaction.channel;
  const info = channel ? get(channel.id) : null;

  if (!channel || !info) {
    return interaction.editReply('⚠️ このチャンネルはグローバルチャットに参加していません。');
  }

  // Webhook の削除（存在すれば）
  try {
    if ('fetchWebhooks' in channel) {
      const webhooks = await channel.fetchWebhooks();
      const wh = webhooks.find((w) => w.id === info.webhookId);
      if (wh) await wh.delete('Global chat bot による退出');
    }
  } catch (err) {
    console.warn('Webhook削除に失敗（手動削除済みの可能性）:', errMessage(err));
  }

  remove(channel.id);

  await interaction.editReply(
    `✅ **#${channel.name}** をグローバルチャットから退出しました。`
  );
}
