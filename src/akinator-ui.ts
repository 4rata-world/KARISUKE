// アーティストあてゲームの画面
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder,
  ModalBuilder, TextInputBuilder, TextInputStyle,
} from 'discord.js';
import { QUESTIONS } from './akinator-data.js';
import { advance, type ArtistEntry, type Session } from './akinator-engine.js';

export interface View {
  content?: string;
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
}

const COLOR = 0x9b59b6;

const button = (id: string, action: string, label: string, style: ButtonStyle): ButtonBuilder =>
  new ButtonBuilder().setCustomId(`akn:${id}:${action}`).setLabel(label).setStyle(style);

const row = (...buttons: ButtonBuilder[]): ActionRowBuilder<ButtonBuilder> =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(buttons);

function questionView(s: Session, text: string): View {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`🔮 質問 ${s.asked.length + 1}`)
    .setDescription(`**${text}**`)
    .setFooter({ text: '好きなアーティストを1人、思い浮かべて答えてください（この画面は、あなただけに見えます）' });
  return {
    embeds: [embed],
    components: [
      row(
        button(s.id, 'y', 'はい', ButtonStyle.Success),
        button(s.id, 'py', 'たぶんそう', ButtonStyle.Primary),
        button(s.id, 'u', 'わからない', ButtonStyle.Secondary),
        button(s.id, 'pn', 'たぶん違う', ButtonStyle.Primary),
        button(s.id, 'n', 'いいえ', ButtonStyle.Danger)
      ),
      row(button(s.id, 'quit', 'やめる', ButtonStyle.Secondary)),
    ],
  };
}

function guessView(s: Session, entry: ArtistEntry): View {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle('🔮 もしかして…')
    .setDescription(`あなたが思い浮かべているのは\n## ${entry.name}\nですか？`)
    .setFooter({ text: `質問${s.asked.length}回${s.guesses > 0 ? `・${s.guesses}回外しました` : ''}` });
  return {
    embeds: [embed],
    components: [
      row(
        button(s.id, 'ok', '🎉 正解！', ButtonStyle.Success),
        button(s.id, 'ng', '違う', ButtonStyle.Danger)
      ),
    ],
  };
}

export function winView(s: Session, name: string): View {
  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle('🎉 当たりました！')
    .setDescription(`**${name}** ですね！ 質問${s.asked.length}回で当てました。`);
  return { embeds: [embed], components: [row(button(s.id, 'again', 'もう一回', ButtonStyle.Primary))] };
}

function giveUpView(s: Session): View {
  const embed = new EmbedBuilder()
    .setColor(0xed4245)
    .setTitle('🤔 降参です…')
    .setDescription('思い浮かべたアーティストが、分かりませんでした。\n教えてもらえると、次から当てられるようになります。');
  return {
    embeds: [embed],
    components: [
      row(
        button(s.id, 'teach', '答えを教える', ButtonStyle.Primary),
        button(s.id, 'again', 'もう一回', ButtonStyle.Secondary)
      ),
    ],
  };
}

export function thanksView(s: Session, name: string): View {
  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle('📚 ありがとう！')
    .setDescription(`**${name}** を覚えました。次は、当てられるかも。`);
  return { embeds: [embed], components: [row(button(s.id, 'again', 'もう一回', ButtonStyle.Primary))] };
}

// ゲームの状態から、いま出す画面を決める（質問／当てにいく／降参）
export function viewFor(s: Session): View {
  const step = advance(s);
  if (step.kind === 'ask') return questionView(s, step.question.text);
  if (step.kind === 'guess') return guessView(s, step.entry);
  return giveUpView(s);
}

export function teachModal(sessionId: string): ModalBuilder {
  const name = new TextInputBuilder()
    .setCustomId('name').setLabel('思い浮かべていたアーティスト')
    .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100);
  return new ModalBuilder()
    .setCustomId(`akn-modal:${sessionId}`)
    .setTitle('答えを教える')
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(name));
}

export const QUESTION_COUNT = QUESTIONS.length;
