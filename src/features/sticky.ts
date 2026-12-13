// 固定メッセージ: 投稿を見て出し直す。/sticky set の入力画面（モーダル）の受け取りもここ
import { Events, MessageFlags, PermissionFlagsBits, type Client } from 'discord.js';
import { getSetting, setSetting } from '../config.js';
import { hasSticky, postSticky, refreshStickyIndex, scheduleSticky } from '../sticky.js';
import { errMessage } from '../utils.js';

export function register(client: Client): void {
  refreshStickyIndex();

  client.on(Events.MessageCreate, (message) => {
    if (!message.inGuild() || message.author.id === client.user?.id) return;
    if (!hasSticky(message.channelId)) return;
    scheduleSticky(client, message.guildId, message.channelId);
  });

  // /sticky set で開いた入力画面が、送信されたとき
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isModalSubmit() || !interaction.customId.startsWith('sticky:')) return;
    if (!interaction.inCachedGuild()) return;
    const flags = MessageFlags.Ephemeral;

    try {
      if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
        await interaction.reply({ content: '⚠️ 「サーバーの管理」の権限が必要です。', flags });
        return;
      }
      const channelId = interaction.customId.split(':')[1] ?? '';
      const title = interaction.fields.getTextInputValue('title').trim();
      const description = interaction.fields.getTextInputValue('description').trim();
      const colorText = interaction.fields.getTextInputValue('color').trim();

      if (!description) {
        await interaction.reply({ content: '⚠️ 本文が空です。', flags });
        return;
      }
      let color: number | null = null;
      if (colorText) {
        const m = colorText.match(/^#?([0-9a-f]{6})$/i);
        if (!m) {
          await interaction.reply({ content: '⚠️ 色は `#FF8800` のように、6桁で入力してください。', flags });
          return;
        }
        color = parseInt(m[1], 16);
      }

      const all = getSetting(interaction.guildId, 'sticky') ?? {};
      all[channelId] = {
        title: title || null,
        description,
        color,
        messageId: all[channelId]?.messageId ?? null,
      };
      setSetting(interaction.guildId, 'sticky', all);
      refreshStickyIndex();

      await interaction.deferReply({ flags });
      await postSticky(client, interaction.guildId, channelId);
      await interaction.editReply(`✅ <#${channelId}> に、固定メッセージを設定しました。誰かが投稿すると、数秒後に、いちばん下に出し直します。`);
    } catch (err) {
      console.error('固定メッセージの設定に失敗:', errMessage(err));
      if (interaction.deferred || interaction.replied) await interaction.editReply('❌ 設定に失敗しました。').catch(() => {});
      else await interaction.reply({ content: '❌ 設定に失敗しました。', flags }).catch(() => {});
    }
  });
}
