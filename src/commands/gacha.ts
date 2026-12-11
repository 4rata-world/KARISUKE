import { SlashCommandBuilder, MessageFlags, type ChatInputCommandInteraction } from 'discord.js';
import { gachaReply } from '../gacha-ui.js';

export const data = new SlashCommandBuilder()
  .setName('gacha')
  .setDescription('あなたの好みに合いそうな曲を、1曲出します');

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  await interaction.deferReply();
  try {
    const result = await gachaReply(interaction.guildId, interaction.user.id);
    if (!result.ok) {
      // 引けなかったときの案内は、本人にだけ見せる
      await interaction.deleteReply().catch(() => {});
      return interaction.followUp({ content: result.content, flags: MessageFlags.Ephemeral });
    }
    return interaction.editReply(result.payload);
  } catch (err) {
    console.error(err);
    return interaction.editReply('❌ 曲を探せませんでした。少し待ってからもう一度試してください。');
  }
}
