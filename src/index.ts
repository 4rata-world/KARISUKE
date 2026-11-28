import 'dotenv/config';
import {
  Client,
  GatewayIntentBits,
  Partials,
  Collection,
  WebhookClient,
  Events,
  REST,
  Routes,
  ActivityType,
  MessageFlags,
  type Message,
} from 'discord.js';
import type { TextResult } from 'deepl-node';

import { getAll, has, getBannedUsers, type ChannelInfo } from './registry.js';
import { getGlossaryId, base } from './glossary.js';
import { getTranslator, toSource, toTarget } from './translator.js';
import { loadCommands, loadFeatures } from './loader.js';
import { errMessage, requireEnv } from './utils.js';
import type { Command } from './types.js';

const translator = getTranslator();

// DeepLの使用量を10分ごとに確認する
let usageCache = { at: 0, limitReached: false };
async function translationAvailable(): Promise<boolean> {
  if (Date.now() - usageCache.at < 10 * 60 * 1000) return !usageCache.limitReached;
  try {
    const usage = await translator.getUsage();
    usageCache = { at: Date.now(), limitReached: usage.anyLimitReached() };
    if (usage.character) {
      const pct = Math.round((usage.character.count / usage.character.limit) * 100);
      if (pct >= 90) console.warn(`⚠️ DeepLの使用量が${pct}%です`);
    }
  } catch (err) {
    console.error('使用量の確認に失敗:', errMessage(err));
    usageCache = { at: Date.now(), limitReached: false };
  }
  return !usageCache.limitReached;
}

interface Quote {
  name: string;
  snippet: string;
}

interface ForwardRecord {
  info: ChannelInfo;
  id: string;
}

interface ForwardEntry {
  content: string;
  quote: Quote | null;
  guildId: string | null;
  srcLang: string | null;
  records: ForwardRecord[];
}

type TranslateFn = (lang: string | null) => Promise<string>;

// 元のメッセージID → { content, quote, guildId, srcLang, records }（削除・編集の連動用）
const forwarded = new Map<string, ForwardEntry>();

// 言語ごとに1回だけ翻訳する関数を作る
// guildId と srcLang を渡すと、スラング辞書（用語集）があればそれを使う
function makeTranslateTo(
  content: string | null | undefined,
  canTranslate: boolean,
  guildId: string | null = null,
  srcLang: string | null = null
): TranslateFn {
  const cache = new Map<string, string>();
  return async function translateTo(lang) {
    if (!content || !lang || !canTranslate) return content ?? '';
    const cached = cache.get(lang);
    if (cached !== undefined) return cached;

    let translated: string;
    try {
      const glossaryId = guildId && srcLang ? getGlossaryId(guildId, srcLang, lang) : null;
      let result: TextResult | undefined;
      if (glossaryId && srcLang) {
        try {
          result = await translator.translateText(content, toSource(base(srcLang)), toTarget(lang), {
            glossary: glossaryId,
          });
        } catch (err) {
          console.error('用語集つきの翻訳に失敗、通常の翻訳に切り替え:', errMessage(err));
        }
      }
      result ??= await translator.translateText(content, null, toTarget(lang));
      translated = result.text;
    } catch (err) {
      console.error('翻訳失敗:', errMessage(err));
      translated = content;
    }
    cache.set(lang, translated);
    return translated;
  };
}

// 返信先の引用（名前と本文の冒頭）を作る
async function buildQuote(message: Message): Promise<Quote | null> {
  if (!message.reference?.messageId) return null;
  try {
    const ref = await message.fetchReference();
    const name = (ref.member?.displayName ?? ref.author.username).slice(0, 40);
    let snippet = ref.content
      .split('\n')
      .filter((l) => !l.startsWith('> ') && !l.startsWith('-# '))
      .join(' ')
      .replace(/https?:\/\/\S+/g, '🔗リンク') // URLは埋め込みが出ないよう置き換える
      .trim();
    if (snippet.length > 60) snippet = snippet.slice(0, 60) + '…';
    if (!snippet) snippet = ref.attachments.size > 0 ? '📎' : '';
    return snippet ? { name, snippet } : null;
  } catch {
    return null;
  }
}

// 転送先に送る本文を作る
async function render(
  message: Message,
  info: ChannelInfo,
  translateTo: TranslateFn,
  canTranslate: boolean,
  quote: Quote | null,
  quoteTranslateTo: TranslateFn
): Promise<string | null> {
  const text = await translateTo(info.language);

  let quoteLine: string | null = null;
  if (quote) {
    const q = (await quoteTranslateTo(info.language)).replace(/\n/g, ' ');
    quoteLine = `> ↩ **${quote.name}**: ${q}`;
  }

  const notice = !canTranslate && message.content && info.language
    ? '-# ⚠️ 翻訳の上限に達したため、原文のまま転送しています' : null;
  const attachmentUrls = [...message.attachments.values()].map((a) => a.url);

  const body = [quoteLine, text, notice, ...attachmentUrls].filter(Boolean).join('\n');
  return body ? body.slice(0, 2000) : null;
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember],
});

const commands = new Collection<string, Command>();
for (const command of await loadCommands()) {
  commands.set(command.data.name, command);
}

// src/features/ の機能を読み込む
await loadFeatures(client);

client.once(Events.ClientReady, async (c) => {
  console.log(`✅ Logged in as ${c.user.tag}`);
  c.user.setActivity('/help', { type: ActivityType.Playing });

  try {
    const rest = new REST().setToken(requireEnv('DISCORD_TOKEN'));
    await rest.put(Routes.applicationCommands(c.user.id), {
      body: [...commands.values()].map((cmd) => cmd.data.toJSON()),
    });
    console.log('✅ スラッシュコマンドを登録しました');
  } catch (err) {
    console.error('コマンド登録失敗:', errMessage(err));
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isAutocomplete()) {
    try {
      await commands.get(interaction.commandName)?.autocomplete?.(interaction);
    } catch (err) {
      console.error('入力補完に失敗:', errMessage(err));
    }
    return;
  }
  if (!interaction.isChatInputCommand()) return;
  if (!client.isReady()) return;
  const command = commands.get(interaction.commandName);
  if (!command) return;
  try {
    // サーバーの中で使うコマンドが、DMなどで実行されたときの対策
    if (!command.allowDM && !interaction.inCachedGuild()) {
      await interaction.reply({
        content: '⚠️ このコマンドはサーバーの中で使ってください。',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await command.execute(interaction, client);
  } catch (err) {
    console.error(err);
    const reply = { content: '❌ エラーが発生しました。', flags: MessageFlags.Ephemeral } as const;
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(reply);
    } else {
      await interaction.reply(reply);
    }
  }
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  if (message.webhookId) return;
  if (!message.guildId) return;
  if (!has(message.channelId)) return;

  const guildId = message.guildId;
  const banned = getBannedUsers(guildId);
  if (banned.includes(message.author.id)) return;

  const channels = getAll();
  if (channels[message.channelId]?.paused) return;
  const srcLang = channels[message.channelId]?.language ?? null;

  // 同じサーバー内の、他のチャンネルだけ
  const targets = Object.entries(channels).filter(
    ([channelId, info]) =>
      channelId !== message.channelId && info.guildId === guildId && !info.paused
  );
  if (targets.length === 0) return;

  const canTranslate = await translationAvailable();
  const translateTo = makeTranslateTo(message.content, canTranslate, guildId, srcLang);

  const quote = await buildQuote(message);
  const quoteTranslateTo = makeTranslateTo(quote?.snippet, canTranslate);

  const username = (message.member?.displayName ?? message.author.username).slice(0, 80);
  const avatarURL = message.author.displayAvatarURL({ extension: 'png', size: 128 });

  const records: ForwardRecord[] = [];

  await Promise.allSettled(
    targets.map(async ([channelId, info]) => {
      try {
        const finalContent = await render(
          message, info, translateTo, canTranslate, quote, quoteTranslateTo
        );

        const webhook = new WebhookClient({
          id: info.webhookId,
          token: info.webhookToken,
        });
        const sent = await webhook.send({
          content: finalContent ?? undefined,
          embeds: message.embeds.slice(0, 10),
          username,
          avatarURL,
          allowedMentions: { parse: [] },
        });
        records.push({ info, id: sent.id });
      } catch (err) {
        console.error(`転送失敗 → ${channelId}:`, errMessage(err));
      }
    })
  );

  // 削除・編集の連動用に記録（古いものから消して、最大2000件）
  if (records.length > 0) {
    forwarded.set(message.id, {
      content: message.content,
      quote,
      guildId,
      srcLang,
      records,
    });
    if (forwarded.size > 2000) {
      const oldest = forwarded.keys().next().value;
      if (oldest !== undefined) forwarded.delete(oldest);
    }
  }
});

// 元のメッセージが編集されたら、転送先も書き換える
client.on(Events.MessageUpdate, async (_oldMessage, updated) => {
  const entry = forwarded.get(updated.id);
  if (!entry) return;

  let newMessage: Message;
  if (updated.partial) {
    try {
      newMessage = await updated.fetch();
    } catch {
      return;
    }
  } else {
    newMessage = updated;
  }

  // 本文が変わっていない更新（リンクのプレビュー表示など）は無視
  if (newMessage.content === entry.content) return;
  entry.content = newMessage.content;

  const canTranslate = await translationAvailable();
  const translateTo = makeTranslateTo(newMessage.content, canTranslate, entry.guildId, entry.srcLang);
  const quoteTranslateTo = makeTranslateTo(entry.quote?.snippet, canTranslate);

  await Promise.allSettled(
    entry.records.map(async ({ info, id }) => {
      try {
        const finalContent = await render(
          newMessage, info, translateTo, canTranslate, entry.quote, quoteTranslateTo
        );
        if (!finalContent) return;

        const webhook = new WebhookClient({
          id: info.webhookId,
          token: info.webhookToken,
        });
        await webhook.editMessage(id, {
          content: finalContent,
          allowedMentions: { parse: [] },
        });
      } catch (err) {
        console.error('転送先の編集に失敗:', errMessage(err));
      }
    })
  );
});

// 元のメッセージが消されたら、転送先も消す
client.on(Events.MessageDelete, async (message) => {
  const entry = forwarded.get(message.id);
  if (!entry) return;
  forwarded.delete(message.id);

  await Promise.allSettled(
    entry.records.map(async ({ info, id }) => {
      try {
        const webhook = new WebhookClient({
          id: info.webhookId,
          token: info.webhookToken,
        });
        await webhook.deleteMessage(id);
      } catch (err) {
        console.error('転送先の削除に失敗:', errMessage(err));
      }
    })
  );
});

client.login(requireEnv('DISCORD_TOKEN'));
