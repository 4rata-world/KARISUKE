import {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags,
  type AutocompleteInteraction, type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting, setSetting, type ReleaseConfig } from '../config.js';
import { searchArtists, getArtist, getAlbums, type ItunesArtist } from '../itunes.js';
import { checkReleases } from '../features/releases.js';
import { getPlaylistArtists, isLinked } from '../spotify-api.js';
import { errMessage } from '../utils.js';

export const data = new SlashCommandBuilder()
  .setName('release')
  .setDescription('好きなアーティストの新譜を通知します')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s
    .setName('add')
    .setDescription('通知するアーティストを追加（カンマ区切りで複数まとめて追加できます）')
    .addStringOption((o) => o
      .setName('artist').setDescription('アーティスト名（例: YOASOBI, Ado, Eve）')
      .setRequired(true).setAutocomplete(true)))
  .addSubcommand((s) => s
    .setName('import')
    .setDescription('Spotifyプレイリストのアーティストをまとめて追加（/playlist set が必要）')
    .addIntegerOption((o) => o
      .setName('limit').setDescription('追加する人数（曲数が多い順。初期値30）')
      .setMinValue(1).setMaxValue(100)))
  .addSubcommand((s) => s
    .setName('remove')
    .setDescription('通知するアーティストから外す')
    .addStringOption((o) => o
      .setName('artist').setDescription('外すアーティスト')
      .setRequired(true).setAutocomplete(true)))
  .addSubcommand((s) => s.setName('list').setDescription('登録しているアーティストの一覧'))
  .addSubcommand((s) => s
    .setName('channel')
    .setDescription('新譜を送るチャンネルを設定')
    .addChannelOption((o) => o
      .setName('channel').setDescription('送り先のチャンネル')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setRequired(true)))
  .addSubcommand((s) => s.setName('check').setDescription('今すぐ新譜を確認する'));

const emptyConfig = (): ReleaseConfig => ({ channelId: null, artists: [], seen: [] });

const MAX_AT_ONCE = 20; // /release add で一度に追加できる人数
const SEPARATORS = /[,、，\n]+/;
const busy = new Set<string>(); // まとめて追加している最中のサーバー（二重実行を防ぐ）

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

// 名前（または入力補完で入るアーティストID）からアーティストを探す
// strict が true のときは、名前が完全に一致するものだけを選ぶ（別人を登録しないため）
async function findArtist(query: string, strict: boolean): Promise<ItunesArtist | null> {
  if (/^\d+$/.test(query)) return getArtist(query);
  const results = await searchArtists(query, 5, 8000);
  const exact = results.find((a) => normalize(a.artistName) === normalize(query));
  return exact ?? (strict ? null : (results[0] ?? null));
}

// 1人ぶんの登録。いまある作品は通知しない（これから出る新譜だけ通知する）
async function registerArtist(
  guildId: string,
  artist: ItunesArtist
): Promise<'added' | 'exists' | 'error'> {
  const id = String(artist.artistId);
  if ((getSetting(guildId, 'release') ?? emptyConfig()).artists.some((a) => a.id === id)) {
    return 'exists';
  }

  let existing: string[];
  try {
    existing = (await getAlbums(id)).map((a) => String(a.collectionId));
  } catch (err) {
    console.error(`既存の作品の取得に失敗 (${artist.artistName}):`, errMessage(err));
    return 'error';
  }

  // 保存の直前に最新の設定を読み直す（新譜の確認と同時に動いても、上書きしないため）
  const latest = getSetting(guildId, 'release') ?? emptyConfig();
  if (latest.artists.some((a) => a.id === id)) return 'exists';
  latest.artists.push({ id, name: artist.artistName });
  latest.seen.push(...existing);
  setSetting(guildId, 'release', latest);
  return 'added';
}

interface Tally {
  added: string[];
  exists: string[];
  notFound: string[];
  failed: string[];
}

const emptyTally = (): Tally => ({ added: [], exists: [], notFound: [], failed: [] });

function names(list: string[]): string {
  const shown = list.slice(0, 15).join('、');
  return list.length > 15 ? `${shown} …ほか${list.length - 15}人` : shown;
}

function summarize(t: Tally, guildId: string): string {
  const lines: string[] = [];
  if (t.added.length > 0) lines.push(`✅ 登録 ${t.added.length}人: ${names(t.added)}`);
  if (t.exists.length > 0) lines.push(`⚠️ すでに登録済み ${t.exists.length}人: ${names(t.exists)}`);
  if (t.notFound.length > 0) {
    lines.push(`❓ 見つからなかった ${t.notFound.length}人: ${names(t.notFound)}`);
  }
  if (t.failed.length > 0) {
    lines.push(`❌ 失敗 ${t.failed.length}人（iTunesに接続できませんでした。あとでもう一度）: ${names(t.failed)}`);
  }
  if (t.added.length > 0) lines.push('これから出る新譜を通知します。間違いは `/release remove` で外せます。');
  if (!getSetting(guildId, 'release')?.channelId) {
    lines.push('⚠️ 送り先が未設定です。`/release channel` で設定してください。');
  }
  return lines.join('\n').slice(0, 2000);
}

export async function autocomplete(interaction: AutocompleteInteraction) {
  const sub = interaction.options.getSubcommand();
  const input = interaction.options.getFocused();

  if (sub === 'add') {
    // カンマ区切りで入力中は、最後の名前だけを検索する
    const parts = input.split(SEPARATORS);
    const query = (parts.pop() ?? '').trim();
    if (query.length === 0) return interaction.respond([]);
    const prefix = parts.map((p) => p.trim()).filter(Boolean).join(', ');

    const artists = await searchArtists(query, 10).catch(() => [] as ItunesArtist[]);
    return interaction.respond(
      artists.map((a) => {
        const id = String(a.artistId);
        const value = prefix ? `${prefix}, ${id}` : id;
        return {
          name: `${a.artistName}${a.primaryGenreName ? ` (${a.primaryGenreName})` : ''}`.slice(0, 100),
          value: value.length <= 100 ? value : id,
        };
      })
    );
  }

  if (sub === 'remove') {
    const cfg = interaction.guildId ? getSetting(interaction.guildId, 'release') : null;
    const q = input.trim().toLowerCase();
    const matched = (cfg?.artists ?? []).filter((a) => a.name.toLowerCase().includes(q)).slice(0, 25);
    return interaction.respond(matched.map((a) => ({ name: a.name.slice(0, 100), value: a.id })));
  }
}

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;

  if (sub === 'add') {
    const queries: string[] = [
      ...new Set<string>(
        interaction.options.getString('artist', true).split(SEPARATORS).map((s) => s.trim()).filter(Boolean)
      ),
    ];
    if (queries.length === 0) {
      return interaction.reply({ content: '⚠️ アーティスト名を入力してください。', flags });
    }
    if (queries.length > MAX_AT_ONCE) {
      return interaction.reply({
        content: `⚠️ 一度に追加できるのは${MAX_AT_ONCE}人までです（${queries.length}人入力されています）。`,
        flags,
      });
    }
    if (busy.has(guildId)) {
      return interaction.reply({ content: '⚠️ 追加の処理中です。終わるまで待ってください。', flags });
    }

    busy.add(guildId);
    try {
      await interaction.deferReply({ flags });
      const tally = emptyTally();
      for (const [i, query] of queries.entries()) {
        if (i > 0) await sleep(2000); // iTunes APIに優しく
        try {
          const artist = await findArtist(query, false);
          if (!artist) {
            tally.notFound.push(query);
            continue;
          }
          const result = await registerArtist(guildId, artist);
          if (result === 'added') tally.added.push(artist.artistName);
          else if (result === 'exists') tally.exists.push(artist.artistName);
          else tally.failed.push(artist.artistName);
        } catch (err) {
          console.error(`アーティストの検索に失敗 (${query}):`, errMessage(err));
          tally.failed.push(query);
        }
      }
      return interaction.editReply(summarize(tally, guildId));
    } finally {
      busy.delete(guildId);
    }
  }

  if (sub === 'import') {
    const playlist = getSetting(guildId, 'playlist');
    if (!playlist) {
      return interaction.reply({ content: '⚠️ 先に `/playlist set` でプレイリストを設定してください。', flags });
    }
    if (!isLinked()) {
      return interaction.reply({ content: '⚠️ Spotifyがまだ連携されていません。', flags });
    }
    if (busy.has(guildId)) {
      return interaction.reply({ content: '⚠️ 追加の処理中です。終わるまで待ってください。', flags });
    }

    busy.add(guildId);
    try {
      await interaction.deferReply({ flags });
      const limit = interaction.options.getInteger('limit') ?? 30;

      let artists: { name: string; count: number }[];
      try {
        artists = await getPlaylistArtists(playlist.playlistId);
      } catch (err) {
        console.error(err);
        return interaction.editReply(`❌ プレイリストを読み込めませんでした。\n${errMessage(err)}`);
      }
      if (artists.length === 0) {
        return interaction.editReply('プレイリストからアーティストを読み取れませんでした（曲が入っていないか、アーティスト情報が取れませんでした）。');
      }

      const top = artists.slice(0, limit);
      const tally = emptyTally();
      for (const [i, entry] of top.entries()) {
        if (i > 0) await sleep(2000); // iTunes APIに優しく
        if (i > 0 && i % 10 === 0) {
          await interaction.editReply(`⏳ 追加中… ${i}/${top.length}人`).catch(() => {});
        }
        try {
          // 別人を登録しないよう、名前が完全に一致するものだけを選ぶ
          const artist = await findArtist(entry.name, true);
          if (!artist) {
            tally.notFound.push(entry.name);
            continue;
          }
          const result = await registerArtist(guildId, artist);
          if (result === 'added') tally.added.push(artist.artistName);
          else if (result === 'exists') tally.exists.push(artist.artistName);
          else tally.failed.push(artist.artistName);
        } catch (err) {
          console.error(`アーティストの検索に失敗 (${entry.name}):`, errMessage(err));
          tally.failed.push(entry.name);
        }
      }

      const header = `プレイリストの曲数が多い順に、上位${top.length}人（全${artists.length}人）を調べました。\n`;
      return interaction.editReply((header + summarize(tally, guildId)).slice(0, 2000));
    } finally {
      busy.delete(guildId);
    }
  }

  const cfg = getSetting(guildId, 'release') ?? emptyConfig();

  if (sub === 'remove') {
    const key = interaction.options.getString('artist', true).trim();
    const target = cfg.artists.find((a) => a.id === key || a.name === key);
    if (!target) {
      return interaction.reply({ content: '⚠️ そのアーティストは登録されていません。', flags });
    }
    cfg.artists = cfg.artists.filter((a) => a.id !== target.id);
    setSetting(guildId, 'release', cfg);
    return interaction.reply({ content: `✅ **${target.name}** を外しました。`, flags });
  }

  if (sub === 'list') {
    const lines = [
      `📍 送り先: ${cfg.channelId ? `<#${cfg.channelId}>` : '未設定'}`,
      cfg.artists.length > 0
        ? `${cfg.artists.length}人: ${cfg.artists.map((a) => a.name).join('、')}`
        : '登録しているアーティストはいません。`/release add` で追加できます。',
    ];
    return interaction.reply({ content: lines.join('\n').slice(0, 2000), flags });
  }

  if (sub === 'channel') {
    const channel = interaction.options.getChannel('channel', true, [
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement,
    ]);
    const me = interaction.guild.members.me;
    if (!me || !channel.permissionsFor(me)?.has(['ViewChannel', 'SendMessages', 'EmbedLinks'])) {
      return interaction.reply({
        content: '❌ Botがそのチャンネルに送信できません（表示・メッセージ送信・埋め込みリンクの権限を確認してください）。',
        flags,
      });
    }
    cfg.channelId = channel.id;
    setSetting(guildId, 'release', cfg);
    return interaction.reply({ content: `✅ 新譜の送り先を <#${channel.id}> にしました。`, flags });
  }

  // check
  await interaction.deferReply({ flags });
  const sent = await checkReleases(interaction.client, guildId);
  return interaction.editReply(
    sent > 0 ? `✅ ${sent}件の新譜を通知しました。` : '新しい作品はありませんでした。'
  );
}
