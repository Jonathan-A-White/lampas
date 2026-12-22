// src/sermons/video.ts — the video a sermon address plays (mw-qtu3zvz.83, docs/sermons.md 'The player'): a YouTube address is a video id for the IFrame player. Anything else is not a video the app plays: it opens on the web as ever.

/** A video the app plays: a YouTube one, by its id. */
export type Video = { kind: 'youtube'; id: string };

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const onHost = (host: string, domain: string): boolean => host === domain || host.endsWith(`.${domain}`);

function youtubeId(url: URL): string | undefined {
  const host = url.hostname.toLowerCase();
  let id: string | undefined;
  if (onHost(host, 'youtu.be')) id = url.pathname.split('/')[1];
  else if (onHost(host, 'youtube.com') || onHost(host, 'youtube-nocookie.com')) {
    const [, first, second] = url.pathname.split('/');
    id = first === 'watch' ? (url.searchParams.get('v') ?? undefined) : first === 'embed' || first === 'live' || first === 'shorts' ? second : undefined;
  }
  return id !== undefined && YOUTUBE_ID.test(id) ? id : undefined;
}

/** The video an https address plays in the app, or undefined (a look-alike host, a channel page, a text page). */
export function videoOf(address: string): Video | undefined {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:') return undefined;
  const id = youtubeId(url);
  return id === undefined ? undefined : { kind: 'youtube', id };
}
