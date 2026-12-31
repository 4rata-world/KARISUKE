import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  type ChatInputCommandInteraction, type Guild, type GuildMember, type GuildTextBasedChannel,
} from 'discord.js';
import { errMessage } from '../utils.js';

const REPLY_LIMIT = 14 * 60 * 1000; // Discordの返信は15分で期限切れになるので、超えたらDMで送る

const CHANNEL_TYPES = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.GuildVoice,
  ChannelType.PublicThread,
  ChannelType.AnnouncementThread,
] as const;

// サイトごとのドメイン（サブドメインも含む）
const SITES: { name: string; domains: string[] }[] = [
  { name: 'YouTube', domains: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'] },
  { name: 'Spotify', domains: ['spotify.com', 'spotify.link', 'spotify.app.link'] },
  { name: 'SoundCloud', domains: ['soundcloud.com', 'snd.sc'] },
  { name: 'bandcamp', domains: ['bandcamp.com'] },
  { name: 'ニコニコ動画', domains: ['nicovideo.jp', 'nico.ms'] },
  { name: 'Apple Music', domains: ['music.apple.com', 'music.apple', 'itunes.apple.com'] },
];

// 空白や日本語が来たら、そこでURLの終わりとみなす。続けて貼られたURLは分ける
const URL_PATTERN = /https?:\/\/(?:(?!https?:\/\/)[!#-;=?-{}~])+/gi;
// [文字](URL) は、表示の文字がURLでも1件として数える
const MASKED_LINK = /\[[^\]]*\]\(<?(https?:\/\/[^\s)>]+)>?\)/gi;

export function countLinks(text: string, counts: number[]): void {
  for (const raw of text.replace(MASKED_LINK, ' $1 ').match(URL_PATTERN) ?? []) {
    let host: string;
    try {
      host = new URL(raw.replace(/[.,:;!?)\]}*_~]+$/, '')).hostname;
    } catch {
      continue;
    }
    const i = SITES.findIndex((s) => s.domains.some((d) => host === d || host.endsWith(`.${d}`)));
    if (i >= 0) counts[i] += 1;
  }
}

export const data = new SlashCommandBuilder()
  .setName('linkcount')
  .setDescription('チャンネルに貼られた音楽・動画リンクの数を調べる（サーバーの管理が必要）')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addChannelOption((o) => o
    .setName('channel').setDescription('調べるチャンネル（省略すると、サーバー全体）')
    .addChannelTypes(...CHANNEL_TYPES));

const NEEDED = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory];

// 実行した人とBotの、両方が履歴を読めるチャンネルだけを対象にする
function readable(channel: Parameters<GuildMember['permissionsIn']>[0], member: GuildMember, me: GuildMember): boolean {
  return member.permissionsIn(channel).has(NEEDED) && me.permissionsIn(channel).has(NEEDED);
}

// サーバー全体の対象（テキスト・ボイスのチャット、公開スレッド、フォーラムの投稿）
async function collectTargets(guild: Guild, member: GuildMember, me: GuildMember) {
  const targets = new Map<string, GuildTextBasedChannel>();
  let skipped = 0; // 読めなかったチャンネルの数
  const channels = await guild.channels.fetch();
  const active = await guild.channels.fetchActiveThreads();
  for (const thread of active.threads.values()) {
    if (thread.type !== ChannelType.PrivateThread && readable(thread, member, me)) targets.set(thread.id, thread);
  }

  for (const channel of channels.values()) {
    if (!channel || channel.type === ChannelType.GuildCategory) continue;
    if (!readable(channel, member, me)) {
      skipped += 1;
      continue;
    }
    if (channel.isTextBased()) targets.set(channel.id, channel);
    if (!('threads' in channel)) continue;

    // 閉じた（アーカイブされた）公開スレッド
    let before: string | undefined;
    for (;;) {
      const page = await channel.threads.fetchArchived({ type: 'public', limit: 100, before });
      for (const thread of page.threads.values()) targets.set(thread.id, thread);
      before = page.threads.last()?.id;
      if (!page.hasMore || !before) break;
    }
  }
  return { targets: [...targets.values()], skipped };
}

const running = new Set<string>(); // 読み込み中のサーバー（二重実行を防ぐ）

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    return interaction.reply({ content: '⚠️ このコマンドには「サーバーの管理」の権限が必要です。', flags });
  }
  const picked = interaction.options.getChannel('channel', false, CHANNEL_TYPES);
  const me = interaction.guild.members.me ?? (await interaction.guild.members.fetchMe());
  if (picked && !readable(picked, interaction.member, me)) {
    return interaction.reply({
      content: '⚠️ あなたとBotの両方に、そのチャンネルの「チャンネルを見る」と「メッセージ履歴を読む」の権限が必要です。',
      flags,
    });
  }
  const guildId = interaction.guildId;
  if (running.has(guildId)) {
    return interaction.reply({ content: '⚠️ すでに読み込み中です。終わるまで待ってください。', flags });
  }

  running.add(guildId);
  try {
    await interaction.deferReply({ flags });
    const started = Date.now();
    const { targets, skipped } = picked
      ? { targets: [picked as GuildTextBasedChannel], skipped: 0 }
      : await collectTargets(interaction.guild, interaction.member, me);

    const counts = SITES.map(() => 0);
    const embedCounts = SITES.map(() => 0); // 本文にリンクがなく、埋め込みにだけあるもの
    const perChannel: { id: string; links: number }[] = [];
    const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
    let total = 0;
    let failed = 0;
    let shownAt = Date.now();

    for (const channel of targets) {
      const start = sum(counts);
      try {
        let before: string | undefined;
        for (;;) {
          const batch = await channel.messages.fetch({ limit: 100, before, cache: false });
          const oldest = batch.last();
          if (!oldest) break;
          for (const m of batch.values()) {
            const found = sum(counts);
            countLinks(m.content, counts);
            // 転送されたメッセージの本文も数える
            for (const s of m.messageSnapshots.values()) countLinks(s.content ?? '', counts);
            if (sum(counts) === found) countLinks(m.embeds.map((e) => e.url ?? '').join(' '), embedCounts);
          }
          total += batch.size;
          before = oldest.id;
          if (Date.now() - shownAt > 10_000) {
            shownAt = Date.now();
            await interaction.editReply(`⏳ 読み込み中… ${total}件`).catch(() => {});
          }
        }
      } catch (err) {
        console.error(`読み込みに失敗 (${channel.id}):`, errMessage(err));
        failed += 1;
      }
      perChannel.push({ id: channel.id, links: sum(counts) - start });
    }

    const top = perChannel.filter((c) => c.links > 0).sort((a, b) => b.links - a.links);
    const lines = [
      `🔗 ${picked ? `<#${picked.id}>` : 'サーバー全体'} のリンク数（メッセージ ${total}件を確認）`,
      ...SITES.map((s, i) => `・${s.name}: ${counts[i]}件`),
      `**合計: ${sum(counts)}件**`,
    ];
    if (sum(embedCounts) > 0) lines.push(`（ほかに、埋め込みにだけあるリンク: ${sum(embedCounts)}件）`);
    if (!picked && top.length > 0) {
      lines.push('', '**多いチャンネル**', ...top.slice(0, 10).map((c) => `・<#${c.id}>: ${c.links}件`));
    }
    if (skipped > 0) lines.push(`⚠️ 権限がなくて読めなかったチャンネル: ${skipped}個`);
    if (failed > 0) lines.push(`⚠️ 読み込みに失敗したチャンネル・スレッド: ${failed}個（数が少なく出ている可能性があります）`);
    const result = lines.join('\n');

    if (Date.now() - started < REPLY_LIMIT) return await interaction.editReply(result);
    return await interaction.user.send(result);
  } catch (err) {
    console.error(err);
    return interaction.editReply(`❌ 読み込みに失敗しました。\n${errMessage(err)}`).catch(() => {});
  } finally {
    running.delete(guildId);
  }
}
