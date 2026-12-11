import { SlashCommandBuilder, MessageFlags, type ChatInputCommandInteraction } from 'discord.js';
import { gachaReply } from '../gacha-ui.js';

export const data = new SlashCommandBuilder()
  .setName('gacha')
  .setDescription('あなたの好みに合いそうな、知らないアーティストの曲を1曲出します')
  .addBooleanOption((o) => o
    .setName('known')
    .setDescription('好きなアーティストの曲も含める（初期値: 含めない）'));

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  // 結果は、引いた本人にだけ見える
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    const includeKnown = interaction.options.getBoolean('known') ?? false;
    const result = await gachaReply(interaction.guildId, interaction.user.id, includeKnown);
    return interaction.editReply(result.ok ? result.payload : result.content);
  } catch (err) {
    console.error(err);
    return interaction.editReply('❌ 曲を探せませんでした。少し待ってからもう一度試してください。');
  }
}
