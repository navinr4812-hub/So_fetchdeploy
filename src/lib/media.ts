// Tiny helpers to tell videos and images apart in our shared `images` array.
// We store both kinds of media in the same product field so we don't need a
// schema change — the URL's extension tells us how to render it.

const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i;

export function isVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return VIDEO_EXT.test(url);
}

export function splitMedia(urls: readonly string[] | null | undefined): {
  videos: string[];
  images: string[];
} {
  const videos: string[] = [];
  const images: string[] = [];
  for (const u of urls ?? []) {
    if (!u) continue;
    if (isVideoUrl(u)) videos.push(u);
    else images.push(u);
  }
  return { videos, images };
}
