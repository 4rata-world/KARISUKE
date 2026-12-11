import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  type ChatInputCommandInteraction, type SlashCommandChannelOption,
} from 'discord.js';
import { getGame, startGame, stopGame, FIRST_WORD } from '../shiritori-store.js';

const channelOption = (o: SlashCommandChannelOption) =>
  o.setName('channel').setDescription('対象のチャンネル（省略するとここ）')
    .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);

export const data = new SlashCommandBuilder()
  .setName('shiritori')
  .setDescription('しりとりゲーム')
  .addSubcommand((s) => s
    .setName('start')
    .setDescription('このチャンネルでしりとりを始める（サーバーの管理が必要）')
    .addChannelOption(channelOption))
  .addSubcommand((s) => s
    .setName('stop')
    .setDescription('しりとりを終わる（サーバーの管理が必要）')
    .addChannelOption(channelOption))
  .addSubcommand((s) => s
    .setName('status')
    .setDescription('いまの言葉と連鎖の数、最高記録を表示')
    .addChannelOption(channelOption));

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const channel =
    interaction.options.getChannel('channel', false, [ChannelType.GuildText, ChannelType.GuildAnnouncement]) ??
    interaction.channel;
  if (!channel) {
    return interaction.reply({ content: '⚠️ チャンネルを取得できませんでした。', flags });
  }

  if (sub !== 'status' && !interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    return interaction.reply({ content: '⚠️ このコマンドには「サーバーの管理」の権限が必要です。', flags });
  }

  if (sub === 'start') {
    const me = interaction.guild.members.me;
    if (!me || !channel.permissionsFor(me)?.has(['ViewChannel', 'SendMessages', 'AddReactions'])) {
      return interaction.reply({
        content: '❌ Botがそのチャンネルで動けません（表示・メッセージ送信・リアクションの追加の権限を確認してください）。',
        flags,
      });
    }
    startGame(channel.id, interaction.guildId);
    await channel.send([
      '🎮 **しりとりスタート！**',
      `最初の言葉は「**${FIRST_WORD}**」。「**り**」から始まる言葉をどうぞ！`,
      '',
      '・ひらがな／カタカナで書いてね（漢字や記号が入った発言は、雑談として扱います）',
      '・同じ人が続けて書くことはできません',
      '・「ん」で終わると負けです',
    ].join('\n'));
    return interaction.reply({ content: `✅ <#${channel.id}> でしりとりを始めました。`, flags });
  }

  if (sub === 'stop') {
    const game = getGame(channel.id);
    if (!game?.active) {
      return interaction.reply({ content: '⚠️ このチャンネルでは、しりとりをしていません。', flags });
    }
    stopGame(channel.id);
    return interaction.reply({ content: `✅ <#${channel.id}> のしりとりを終わりました。最高記録は ${game.best} です。`, flags });
  }

  // status
  const game = getGame(channel.id);
  if (!game) {
    return interaction.reply({ content: '⚠️ このチャンネルでは、しりとりをしていません。`/shiritori start` で始められます。', flags });
  }
  return interaction.reply({
    content: [
      `🎮 <#${channel.id}>: ${game.active ? '遊び中' : '停止中'}`,
      `・最後の言葉: ${game.lastWord}`,
      `・次は「${game.required}」から`,
      `・いまの連鎖: ${game.chain}`,
      `・最高記録: ${game.best}`,
    ].join('\n'),
    flags,
  });
}
