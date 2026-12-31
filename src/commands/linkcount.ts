import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { errMessage } from '../utils.js';

const TIME_LIMIT = 12 * 60 * 1000; // 処理に使う最大時間（Discordの返信は15分で期限切れになるため）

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
    .setName('channel').setDescription('調べるチャンネル')
    .addChannelTypes(...CHANNEL_TYPES)
    .setRequired(true));

const running = new Set<string>(); // 読み込み中のサーバー（二重実行を防ぐ）

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    return interaction.reply({ content: '⚠️ このコマンドには「サーバーの管理」の権限が必要です。', flags });
  }
  const channel = interaction.options.getChannel('channel', true, CHANNEL_TYPES);
  const needed = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory];
  if (!channel.permissionsFor(interaction.member)?.has(needed)) {
    return interaction.reply({ content: '⚠️ あなたはそのチャンネルの履歴を読めません。', flags });
  }
  const me = interaction.guild.members.me;
  if (!me || !channel.permissionsFor(me)?.has(needed)) {
    return interaction.reply({
      content: '⚠️ Botに、そのチャンネルの「チャンネルを見る」と「メッセージ履歴を読む」の権限が必要です。',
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
    const counts = SITES.map(() => 0);
    let total = 0;
    let before: string | undefined;
    let oldestAt: number | undefined;
    let truncated = false;

    for (;;) {
      if (Date.now() - started > TIME_LIMIT) {
        truncated = true;
        break;
      }
      const batch = await channel.messages.fetch({ limit: 100, before, cache: false });
      const oldest = batch.last();
      if (!oldest) break;
      for (const m of batch.values()) {
        countLinks(m.content, counts);
        // 転送されたメッセージの本文も数える
        for (const s of m.messageSnapshots.values()) countLinks(s.content ?? '', counts);
      }
      total += batch.size;
      before = oldest.id;
      oldestAt = oldest.createdTimestamp;
      if (total % 1000 === 0) {
        await interaction.editReply(`⏳ 読み込み中… ${total}件`).catch(() => {});
      }
    }

    const lines = [
      `🔗 <#${channel.id}> のリンク数（メッセージ ${total}件を確認）`,
      ...SITES.map((s, i) => `・${s.name}: ${counts[i]}件`),
      `**合計: ${counts.reduce((a, b) => a + b, 0)}件**`,
    ];
    if (truncated && oldestAt !== undefined) {
      lines.push(`⚠️ 時間がかかったため、<t:${Math.floor(oldestAt / 1000)}:D> より前は数えていません。`);
    }
    return interaction.editReply(lines.join('\n'));
  } catch (err) {
    console.error(err);
    return interaction.editReply(`❌ 読み込みに失敗しました。\n${errMessage(err)}`).catch(() => {});
  } finally {
    running.delete(guildId);
  }
}
