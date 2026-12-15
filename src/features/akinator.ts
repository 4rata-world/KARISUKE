// アーティストあて: ボタン（答え・正解・不正解など）と、「答えを教える」入力画面の受け取り
import { Events, MessageFlags, type Client } from 'discord.js';
import { learn } from '../akinator-store.js';
import { endSession, getSession, startSession } from '../akinator-session.js';
import { rejectGuess, submitAnswer, type Answer } from '../akinator-engine.js';
import { teachModal, thanksView, viewFor, winView } from '../akinator-ui.js';
import { errMessage } from '../utils.js';

const ANSWERS: Record<string, Answer> = { y: 'y', py: 'py', u: 'u', pn: 'pn', n: 'n' };
const EXPIRED = {
  content: 'このゲームは、期限が切れました。`/akinator` で、もう一度始めてください。',
  embeds: [],
  components: [],
};

export function register(client: Client): void {
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isButton() && interaction.customId.startsWith('akn:')) {
        const [, sid, action] = interaction.customId.split(':');
        const session = getSession(sid);

        // 「もう一回」は、古いゲームが切れていても、新しく始められる
        if (action === 'again') {
          await interaction.update({ content: '', ...viewFor(startSession(interaction.user.id)) });
          return;
        }
        if (!session) {
          await interaction.update(EXPIRED);
          return;
        }
        if (session.userId !== interaction.user.id) {
          await interaction.reply({ content: '⚠️ これは、ほかの人のゲームです。`/akinator` で、自分のゲームを始めてください。', flags: MessageFlags.Ephemeral });
          return;
        }

        if (action === 'quit') {
          endSession(sid);
          await interaction.update({ content: '終了しました。また遊んでね！', embeds: [], components: [] });
        } else if (action === 'teach') {
          await interaction.showModal(teachModal(sid));
        } else if (action === 'ok' && session.guess) {
          // 当たったので、今回の答えも、そのアーティストの特徴として覚える
          const name = session.guess.name;
          learn(name, session.answers, session.guess.key);
          await interaction.update({ content: '', ...winView(session, name) });
        } else if (action === 'ng') {
          rejectGuess(session);
          await interaction.update({ content: '', ...viewFor(session) });
        } else if (action in ANSWERS) {
          submitAnswer(session, ANSWERS[action]);
          await interaction.update({ content: '', ...viewFor(session) });
        }
        return;
      }

      if (interaction.isModalSubmit() && interaction.customId.startsWith('akn-modal:')) {
        const session = getSession(interaction.customId.split(':')[1] ?? '');
        const name = interaction.fields.getTextInputValue('name').trim();
        if (!session || session.userId !== interaction.user.id) {
          await interaction.reply({ content: 'このゲームは、期限が切れました。', flags: MessageFlags.Ephemeral });
          return;
        }
        if (!name) {
          await interaction.reply({ content: '⚠️ 名前が空です。', flags: MessageFlags.Ephemeral });
          return;
        }
        const learnedName = learn(name, session.answers);
        const view = { content: '', ...thanksView(session, learnedName) };
        if (interaction.isFromMessage()) await interaction.update(view);
        else await interaction.reply({ ...view, flags: MessageFlags.Ephemeral });
      }
    } catch (err) {
      console.error('アーティストあての処理に失敗:', errMessage(err));
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        await interaction
          .reply({ content: '❌ うまくいきませんでした。もう一度試してください。', flags: MessageFlags.Ephemeral })
          .catch(() => {});
      }
    }
  });
}
