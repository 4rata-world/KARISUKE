// しりとり: 設定したチャンネルでの発言を、しりとりとして判定する
import { Events, type Client, type Message } from 'discord.js';
import { getGame, resetState, save } from '../shiritori-store.js';
import { connects, firstKana, lastKana, toReading } from '../shiritori.js';
import { errMessage } from '../utils.js';

// 短い返信を送って、しばらくしたら消す（チャンネルを散らかさないため）
async function tempReply(message: Message<true>, content: string, ms = 8000): Promise<void> {
  try {
    const reply = await message.reply({ content, allowedMentions: { repliedUser: false } });
    setTimeout(() => {
      reply.delete().catch(() => {});
    }, ms);
  } catch (err) {
    console.error('しりとりの返信に失敗:', errMessage(err));
  }
}

export function register(client: Client): void {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || message.webhookId || !message.inGuild()) return;

    const game = getGame(message.channelId);
    if (!game || !game.active) return;

    // ひらがな・カタカナだけの発言（2文字以上）だけを、しりとりの言葉として扱う
    const reading = toReading(message.content);
    if (!reading || reading.length < 2) return;

    const reject = async (reason: string): Promise<void> => {
      await message.react('❌').catch(() => {});
      await tempReply(message, `❌ ${reason}`);
    };

    if (game.lastUserId === message.author.id) return reject('同じ人が続けて書くことはできません。');
    if (!connects(game.required, firstKana(reading))) {
      return reject(`「${game.required}」から始まる言葉を書いてください。`);
    }
    if (game.used.includes(reading)) return reject('その言葉はもう出ています。');

    const last = lastKana(reading);

    // 「ん」で終わったら負け。記録して、新しいゲームを始める
    if (last === 'ん') {
      const chain = game.chain;
      const record = chain > game.best;
      const best = Math.max(game.best, chain);
      Object.assign(game, resetState(game.guildId, best, true));
      save();

      await message.react('💥').catch(() => {});
      await message.channel
        .send({
          content: [
            `💥 「${message.content.trim()}」は「ん」で終わっています。${message.author} の負け！`,
            `連鎖は **${chain}** でした${record ? '（最高記録を更新！🎉）' : `（最高記録: ${best}）`}`,
            '',
            '🎮 新しいゲームを始めます。最初の言葉は「**しりとり**」。「**り**」から始まる言葉をどうぞ！',
          ].join('\n'),
          allowedMentions: { users: [message.author.id] },
        })
        .catch((err) => console.error('しりとりの送信に失敗:', errMessage(err)));
      return;
    }

    // 判定と記録は、await より前にまとめて行う（続けて来た発言と混ざらないように）
    game.used.push(reading);
    game.chain += 1;
    game.best = Math.max(game.best, game.chain);
    game.lastWord = message.content.trim();
    game.required = last;
    game.lastUserId = message.author.id;
    save();

    await message.react('⭕').catch(() => {});
    // のばす音や小さい文字で終わったときは、次の文字を教える
    if (reading.at(-1) !== last) await tempReply(message, `次は「${last}」から`, 15_000);
  });
}
