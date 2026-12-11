// ガチャのボタン（「もう一回」「プレイリストに入れる」）
import { Events, MessageFlags, type Client } from 'discord.js';
import { getSetting } from '../config.js';
import { gachaReply } from '../gacha-ui.js';
import { addNewTracks, isLinked } from '../spotify-api.js';
import { errMessage } from '../utils.js';

export function register(client: Client): void {
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton() || !interaction.customId.startsWith('gacha:')) return;
    if (!interaction.inCachedGuild()) return;

    const [, action, trackId] = interaction.customId.split(':');
    const flags = MessageFlags.Ephemeral;

    try {
      if (action === 'again') {
        // 押した人の好みで、新しいメッセージとして出す
        await interaction.deferReply();
        const result = await gachaReply(interaction.guildId, interaction.user.id);
        if (!result.ok) {
          await interaction.deleteReply().catch(() => {});
          await interaction.followUp({ content: result.content, flags });
          return;
        }
        await interaction.editReply(result.payload);
        return;
      }

      if (action === 'add' && trackId) {
        const cfg = getSetting(interaction.guildId, 'playlist');
        if (!cfg || !isLinked()) {
          await interaction.reply({ content: '⚠️ プレイリストが設定されていません。', flags });
          return;
        }
        await interaction.deferReply({ flags });
        const { added } = await addNewTracks(cfg.playlistId, [`spotify:track:${trackId}`]);
        await interaction.editReply(
          added > 0 ? '✅ プレイリストに入れました。' : 'この曲は、すでにプレイリストに入っています。'
        );
      }
    } catch (err) {
      console.error('ガチャのボタンの処理に失敗:', errMessage(err));
      const content = '❌ うまくいきませんでした。少し待ってからもう一度試してください。';
      if (interaction.deferred || interaction.replied) await interaction.editReply(content).catch(() => {});
      else await interaction.reply({ content, flags }).catch(() => {});
    }
  });
}
