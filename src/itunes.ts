// iTunes Search API（キー不要）。新譜通知に使う
const COUNTRY = process.env.ITUNES_COUNTRY ?? 'JP';

export interface ItunesArtist {
  artistId: number;
  artistName: string;
  primaryGenreName?: string;
  artistLinkUrl?: string;
}

export interface ItunesAlbum {
  collectionId: number;
  collectionName: string;
  artistName: string;
  releaseDate: string;
  collectionViewUrl: string;
  artworkUrl100?: string;
  trackCount?: number;
}

async function getJson<T>(url: string, timeoutMs: number): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`iTunes API ${res.status}`);
  return (await res.json()) as T;
}

interface ArtistResult extends Partial<ItunesArtist> {
  wrapperType: string;
}

interface AlbumResult extends Partial<ItunesAlbum> {
  wrapperType: string;
}

export async function searchArtists(term: string, limit = 10, timeoutMs = 2500): Promise<ItunesArtist[]> {
  const params = new URLSearchParams({
    term,
    entity: 'musicArtist',
    country: COUNTRY,
    limit: String(limit),
  });
  const data = await getJson<{ results: ArtistResult[] }>(
    `https://itunes.apple.com/search?${params}`,
    timeoutMs
  );
  return data.results.filter(
    (r): r is ItunesArtist & ArtistResult => r.artistId !== undefined && r.artistName !== undefined
  );
}

export async function getArtist(artistId: string): Promise<ItunesArtist | null> {
  const params = new URLSearchParams({ id: artistId, country: COUNTRY });
  const data = await getJson<{ results: ArtistResult[] }>(
    `https://itunes.apple.com/lookup?${params}`,
    8000
  );
  const found = data.results.find(
    (r): r is ItunesArtist & ArtistResult => r.artistId !== undefined && r.artistName !== undefined
  );
  return found ?? null;
}

// アーティストの作品（アルバム・シングル・EP）を新しい順に取得
export async function getAlbums(artistId: string): Promise<ItunesAlbum[]> {
  const params = new URLSearchParams({
    id: artistId,
    entity: 'album',
    country: COUNTRY,
    sort: 'recent',
    limit: '25',
  });
  const data = await getJson<{ results: AlbumResult[] }>(
    `https://itunes.apple.com/lookup?${params}`,
    8000
  );
  return data.results.filter(
    (r): r is ItunesAlbum & AlbumResult =>
      r.wrapperType === 'collection' &&
      r.collectionId !== undefined &&
      r.collectionName !== undefined &&
      r.artistName !== undefined &&
      r.releaseDate !== undefined &&
      r.collectionViewUrl !== undefined
  );
}
