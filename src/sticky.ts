// 固定メッセージ: 誰かが投稿したら、古い固定メッセージを消して、いちばん下に出し直す
import { EmbedBuilder, type Client } from 'discord.js';
import { getSetting, listSettings, setSetting, type StickyEntry } from './config.js';
import { errMessage } from './utils.js';

const DEFAULT_COLOR = 0x5865f2;
const REPOST_DELAY_MS = 3000; // 投稿から、出し直すまでの待ち時間（続けて投稿されても、出し直しは数秒に1回まで）

export function buildEmbed(entry: StickyEntry): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(entry.color ?? DEFAULT_COLOR)
    .setDescription(entry.description)
    .setFooter({ text: '📌 固定メッセージ' });
  if (entry.title) embed.setTitle(entry.title);
  return embed;
}

// 固定メッセージがあるチャンネルの一覧（投稿のたびに設定ファイルを読まないための、覚え書き）
const stickyChannels = new Set<string>();

export function refreshStickyIndex(): void {
  stickyChannels.clear();
  for (const [, entries] of listSettings('sticky')) {
    for (const channelId of Object.keys(entries)) stickyChannels.add(channelId);
  }
}

export const hasSticky = (channelId: string): boolean => stickyChannels.has(channelId);

const busy = new Set<string>();   // 出し直している最中のチャンネル
const dirty = new Set<string>();  // 出し直している間に、また投稿があったチャンネル
const timers = new Map<string, ReturnType<typeof setTimeout>>();

// 古い固定メッセージを消して、新しく出す
export async function postSticky(client: Client, guildId: string, channelId: string): Promise<void> {
  if (busy.has(channelId)) {
    dirty.add(channelId);
    return;
  }
  busy.add(channelId);
  try {
    do {
      dirty.delete(channelId);
      const entry = getSetting(guildId, 'sticky')?.[channelId];
      if (!entry) return;

      const channel = await client.channels.fetch(channelId).catch(() => null);
      if (!channel || !channel.isTextBased() || !('send' in channel) || !('messages' in channel)) return;

      if (entry.messageId) await channel.messages.delete(entry.messageId).catch(() => {});
      const sent = await channel.send({ embeds: [buildEmbed(entry)], allowedMentions: { parse: [] } });

      // 出している間に設定が変わっているかもしれないので、最新を読み直して、メッセージIDを保存する
      const latest = getSetting(guildId, 'sticky') ?? {};
      if (latest[channelId]) {
        latest[channelId] = { ...latest[channelId], messageId: sent.id };
        setSetting(guildId, 'sticky', latest);
      }
    } while (dirty.has(channelId));
  } catch (err) {
    console.error('固定メッセージの出し直しに失敗:', errMessage(err));
  } finally {
    busy.delete(channelId);
  }
}

// 少し待ってから出し直す（待っている間の投稿は、まとめて1回にする）
export function scheduleSticky(client: Client, guildId: string, channelId: string): void {
  if (timers.has(channelId)) return;
  timers.set(
    channelId,
    setTimeout(() => {
      timers.delete(channelId);
      void postSticky(client, guildId, channelId);
    }, REPOST_DELAY_MS)
  );
}
