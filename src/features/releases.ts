// 新譜通知: 登録したアーティストの新しい作品を、数時間おきに iTunes API で確認して送る
import { Events, EmbedBuilder, type Client } from 'discord.js';
import { getSetting, listSettings, setSetting } from '../config.js';
import { getAlbums, type ItunesAlbum } from '../itunes.js';
import { errMessage } from '../utils.js';

const INTERVAL_MS = 3 * 60 * 60 * 1000;
const MAX_SEEN = 2000;
const MAX_NOTIFY = 10; // 1回の確認で送る最大件数（登録直後などの大量通知を防ぐ）

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// iTunesでは、作品名の最後に " - Single" や " - EP" が付く
function splitTitle(name: string): { title: string; type: 'Single' | 'EP' | 'Album' } {
  if (name.endsWith(' - Single')) return { title: name.slice(0, -' - Single'.length), type: 'Single' };
  if (name.endsWith(' - EP')) return { title: name.slice(0, -' - EP'.length), type: 'EP' };
  return { title: name, type: 'Album' };
}

function buildEmbed(album: ItunesAlbum): EmbedBuilder {
  const date = new Date(album.releaseDate);
  const upcoming = date.getTime() > Date.now();
  // 日本時間の YYYY-MM-DD
  const dateText = date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
  const { title, type } = splitTitle(album.collectionName);

  const embed = new EmbedBuilder()
    .setColor(0xe67e22)
    .setTitle(`🎵 新譜リリース: ${title}`.slice(0, 256))
    .setURL(album.collectionViewUrl)
    .addFields(
      { name: 'アーティスト', value: album.artistName.slice(0, 1024) },
      { name: 'リリース日', value: upcoming ? `${dateText}（リリース予定）` : dateText },
      { name: 'タイプ', value: type }
    )
    .setFooter({ text: 'iTunes より取得' })
    .setTimestamp();
  if (album.artworkUrl100) {
    embed.setThumbnail(album.artworkUrl100.replace('100x100bb', '600x600bb'));
  }
  return embed;
}

let running = false;

// 通知した件数を返す。guildId を渡すと、そのサーバーだけ確認する
export async function checkReleases(client: Client, onlyGuildId?: string): Promise<number> {
  if (running) return 0;
  running = true;
  let sent = 0;
  try {
    const cache = new Map<string, ItunesAlbum[]>();

    for (const [guildId, cfg] of listSettings('release')) {
      if (onlyGuildId && guildId !== onlyGuildId) continue;
      if (!cfg.channelId || cfg.artists.length === 0) continue;

      const channel = await client.channels.fetch(cfg.channelId).catch(() => null);
      if (!channel || !channel.isTextBased() || !('send' in channel)) continue;

      const seen = new Set(cfg.seen);
      const fresh: ItunesAlbum[] = [];

      for (const artist of cfg.artists) {
        let albums = cache.get(artist.id);
        if (!albums) {
          try {
            albums = await getAlbums(artist.id);
          } catch (err) {
            console.error(`新譜の確認に失敗 (${artist.name}):`, errMessage(err));
            continue;
          }
          cache.set(artist.id, albums);
          await sleep(3000); // iTunes APIに優しく
        }
        for (const album of albums) {
          const key = String(album.collectionId);
          if (!seen.has(key)) {
            seen.add(key);
            fresh.push(album);
          }
        }
      }

      if (fresh.length === 0) continue;

      fresh.sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
      const toNotify = fresh.slice(-MAX_NOTIFY);

      try {
        for (let i = 0; i < toNotify.length; i += 5) {
          await channel.send({ embeds: toNotify.slice(i, i + 5).map(buildEmbed) });
        }
        sent += toNotify.length;
      } catch (err) {
        console.error('新譜通知の送信に失敗:', errMessage(err));
        continue; // 送れなかった分は、次回また通知する
      }

      // 確認している間に設定が変わっているかもしれないので、最新を読み直して保存する
      const latest = getSetting(guildId, 'release');
      if (latest) {
        const keep = Math.max(MAX_SEEN, latest.artists.length * 40);
        const merged = [...new Set([...latest.seen, ...seen])].slice(-keep);
        setSetting(guildId, 'release', { ...latest, seen: merged });
      }
    }
  } finally {
    running = false;
  }
  return sent;
}

export function register(client: Client): void {
  const run = () => {
    checkReleases(client).catch((err) => console.error('新譜の確認に失敗:', errMessage(err)));
  };
  client.once(Events.ClientReady, () => {
    setTimeout(run, 60 * 1000);
    setInterval(run, INTERVAL_MS);
  });
}
