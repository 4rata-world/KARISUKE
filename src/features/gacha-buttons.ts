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

    const [, action, arg] = interaction.customId.split(':');
    const flags = MessageFlags.Ephemeral;

    try {
      if (action === 'again') {
        // 押した人の好みで引く。結果は、押した人にだけ見える
        const isPrivate = interaction.message.flags.has(MessageFlags.Ephemeral);
        if (isPrivate) await interaction.deferUpdate(); // 自分だけに見えるメッセージは、その場で入れ替える
        else await interaction.deferReply({ flags }); // 以前の、全員に見えるメッセージのボタンのとき
        const result = await gachaReply(interaction.guildId, interaction.user.id, arg === 'k');
        if (!result.ok) {
          // 引けなかった理由は、いまの結果を残したまま、別のメッセージで伝える
          if (isPrivate) await interaction.followUp({ content: result.content, flags });
          else await interaction.editReply(result.content);
          return;
        }
        await interaction.editReply(result.payload);
        return;
      }

      if (action === 'add' && arg) {
        const cfg = getSetting(interaction.guildId, 'playlist');
        if (!cfg || !isLinked()) {
          await interaction.reply({ content: '⚠️ プレイリストが設定されていません。', flags });
          return;
        }
        await interaction.deferReply({ flags });
        const { added } = await addNewTracks(cfg.playlistId, [`spotify:track:${arg}`]);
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
