// アーティストあて: ボタン（答え・正解・不正解など）と、「答えを教える」入力画面の受け取り
import { Events, MessageFlags, type Client } from 'discord.js';
import { learn, learnGenres } from '../akinator-store.js';
import { isLinked, searchSpotifyArtists } from '../spotify-api.js';
import { similarity } from '../similarity.js';
import { endSession, getSession, startSession } from '../akinator-session.js';
import { rejectGuess, submitAnswer, type Answer } from '../akinator-engine.js';
import { teachModal, thanksView, viewFor, winView } from '../akinator-ui.js';
import { errMessage } from '../utils.js';

const ANSWERS: Record<string, Answer> = { y: 'y', py: 'py', u: 'u', pn: 'pn', n: 'n' };
// 教えてもらったアーティストのジャンルを、Spotifyで調べて、特徴に足す（Spotifyを連携しているときだけ。失敗しても、ゲームには影響しない）
async function enrichFromSpotify(name: string, key: string): Promise<void> {
  if (!isLinked()) return;
  try {
    const best = (await searchSpotifyArtists(name, 5))
      .map((a) => ({ a, score: similarity(name, a.name) }))
      .sort((x, y) => y.score - x.score)[0];
    if (best && best.score >= 0.75) learnGenres(key, best.a.genres);
  } catch (err) {
    console.error('ジャンルの取得に失敗:', errMessage(err));
  }
}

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
        const taught = learn(name, session.answers);
        const view = { content: '', ...thanksView(session, taught.name) };
        if (interaction.isFromMessage()) await interaction.update(view);
        else await interaction.reply({ ...view, flags: MessageFlags.Ephemeral });
        void enrichFromSpotify(taught.name, taught.key); // 返事のあとに、ジャンルを調べる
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
