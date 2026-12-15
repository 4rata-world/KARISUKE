import { SlashCommandBuilder, MessageFlags, type ChatInputCommandInteraction } from 'discord.js';
import { startSession } from '../akinator-session.js';
import { viewFor } from '../akinator-ui.js';

export const data = new SlashCommandBuilder()
  .setName('akinator')
  .setDescription('思い浮かべた好きなアーティストを、質問で当てます（質問は、あなただけに見えます）');

// DM（サーバー外）でも遊べる
export const allowDM = true;

export async function execute(interaction: ChatInputCommandInteraction) {
  const session = startSession(interaction.user.id);
  // 質問は、本人にだけ見える
  return interaction.reply({ ...viewFor(session), flags: MessageFlags.Ephemeral });
}
