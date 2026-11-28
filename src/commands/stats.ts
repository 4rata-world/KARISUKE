import {
  SlashCommandBuilder, MessageFlags, Team,
  type ChatInputCommandInteraction, type Client,
} from 'discord.js';
import { getTranslator } from '../translator.js';

export const data = new SlashCommandBuilder()
  .setName('global-stats')
  .setDescription('DeepLの今月の使用量を表示します（Botの持ち主のみ）');

// DM（サーバー外）でも使える
export const allowDM = true;

export async function execute(interaction: ChatInputCommandInteraction, client: Client<true>) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  // Botの持ち主だけが使える（使用量は全サーバー合計のため）
  const app = await client.application.fetch();
  const owner = app.owner;
  const ownerId = owner instanceof Team ? (owner.ownerId ?? owner.id) : owner?.id;
  if (interaction.user.id !== ownerId) {
    return interaction.editReply('⚠️ このコマンドはBotの持ち主だけが使えます。');
  }

  const translator = getTranslator();
  const usage = await translator.getUsage();

  if (!usage.character) {
    return interaction.editReply('使用量を取得できませんでした。');
  }

  const { count, limit } = usage.character;
  const pct = Math.round((count / limit) * 100);
  const lines = [
    '📊 **DeepL 今月の使用量**',
    `${count.toLocaleString('ja-JP')} / ${limit.toLocaleString('ja-JP')} 文字（${pct}%）`,
    `残り ${(limit - count).toLocaleString('ja-JP')} 文字`,
  ];
  if (usage.anyLimitReached()) lines.push('⚠️ 上限に達しています。来月までは原文のまま転送されます。');

  await interaction.editReply(lines.join('\n'));
}
