import type { ArtistInfo, SpotifyTrackInfo } from './spotify-api.js';
import { addShared, getProfile } from './taste-store.js';

export const MAX_TRACKS = 1000; // 1人あたり、共有した曲を覚えておく数

// 共有された1曲を記録する。記録したら true
// 記録を止めている人や、すでに記録した曲は、記録しない
export function recordShare(
  guildId: string,
  userId: string,
  track: SpotifyTrackInfo,
  artist: ArtistInfo
): boolean {
  const profile = getProfile(guildId, userId);
  if (profile.optOut || profile.tracks.includes(track.uri)) return false;
  const main = track.artists[0];
  if (!main) return false;

  const entry = (profile.artists[main.id] ??= {
    name: artist.name,
    weight: 0,
    genres: artist.genres,
    manual: false,
  });
  entry.weight += 1;
  if (artist.genres.length > 0) entry.genres = artist.genres;

  profile.tracks.unshift(track.uri);
  if (profile.tracks.length > MAX_TRACKS) profile.tracks.length = MAX_TRACKS;
  addShared(guildId, {
    uri: track.uri,
    name: track.name,
    artists: track.artists.map((a) => a.name),
    artistIds: track.artists.map((a) => a.id),
    genres: artist.genres,
    by: userId,
    image: track.image,
  });
  return true;
}
