// トークンガード: トークンやパスワードのような文字列が貼られたら、すぐに消して知らせる
// ※ 見つけた文字列は、ログにも返信にも載せません（種類の名前だけ）
import { Events, EmbedBuilder, type Client, type Message } from 'discord.js';
import { getSetting } from '../config.js';
import { detectSecrets } from '../secrets.js';
import { sendLog } from './logs.js';
import { errMessage } from '../utils.js';

const recentlyNotified = new Map<string, number>(); // 同じ人にDMを連続で送らないため
const DM_COOLDOWN_MS = 60_000;

async function inspect(message: Message): Promise<void> {
  if (!message.inGuild() || message.author.bot || message.webhookId) return;
  if (!getSetting(message.guildId, 'secretguard')?.enabled) return;

  const kinds = detectSecrets(message.content);
  if (kinds.length === 0) return;

  // 1. すぐに消す
  let deleted = false;
  if (message.deletable) {
    deleted = await message
      .delete()
      .then(() => true)
      .catch((err) => {
        console.error('メッセージの削除に失敗:', errMessage(err));
        return false;
      });
  }

  // 2. 本人に伝える（DMを受け取らない人には、チャンネルに短く出して、あとで消す）
  const notice =
    'メッセージに、トークンやパスワードのような文字列が含まれていたので、消しました。もし本物なら、**すぐに再発行（リセット）してください**。消す前に、誰かに見られたり、写されたりしているかもしれません。';
  const last = recentlyNotified.get(message.author.id);
  if (!last || Date.now() - last > DM_COOLDOWN_MS) {
    recentlyNotified.set(message.author.id, Date.now());
    const sentDm = await message.author.send(notice).then(() => true).catch(() => false);
    if (!sentDm) {
      const reply = await message.channel
        .send({ content: `${message.author} ${notice}`, allowedMentions: { users: [message.author.id] } })
        .catch(() => null);
      if (reply) setTimeout(() => void reply.delete().catch(() => {}), 60_000);
    }
  }

  // 3. 管理者にも知らせる（中身は載せない）
  const embed = new EmbedBuilder()
    .setColor(deleted ? 0xfee75c : 0xed4245)
    .setTitle('🔑 トークンのような文字列を検知しました')
    .addFields(
      { name: 'ユーザー', value: `${message.author} (${message.author.tag})` },
      { name: 'チャンネル', value: `<#${message.channelId}>`, inline: true },
      { name: '種類', value: kinds.join('、'), inline: true },
      {
        name: '対応',
        value: deleted
          ? '消しました（中身は記録していません）'
          : '消せませんでした（Botに「メッセージの管理」の権限があるか確認してください）',
      }
    )
    .setTimestamp();
  await sendLog(message.guild, embed);
}

export function register(client: Client): void {
  const run = (promise: Promise<void>): void => {
    promise.catch((err) => console.error('トークンガードの処理に失敗:', errMessage(err)));
  };
  client.on(Events.MessageCreate, (message) => run(inspect(message)));
  // あとから編集で貼られた場合
  client.on(Events.MessageUpdate, (_old, updated) => {
    if (!updated.partial) run(inspect(updated));
  });
}
