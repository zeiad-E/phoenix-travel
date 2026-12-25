import { localize } from '../utils/localized.js';

// Uploaded files are served by the API at /uploads/<path>; the frontend prefixes the API origin.
const fileUrl = (path) => (path ? `/uploads/${path}` : null);

const variantUrls = (variants) =>
  Object.fromEntries(Object.entries(variants ?? {}).map(([width, path]) => [width, fileUrl(path)]));

// A YouTube or Vimeo link → the address to put in an <iframe>.
export function embedUrlFor(url) {
  const youtube = url?.match(/[?&]v=([\w-]{11})/) ?? url?.match(/youtu\.be\/([\w-]{11})/);
  if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube[1]}`;
  const vimeo = url?.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

// A photo, video or embedded video on a public page. `variants` is { "480": url, "960": url, ... }
// for a srcset; `src` is the largest.
export function publicMediaView(media, lang) {
  if (!media) return null;
  const view = { id: media.id, kind: media.kind, alt: localize(media.alt, lang), width: media.width, height: media.height };
  if (media.kind === 'EMBED') return { ...view, url: media.url, embedUrl: embedUrlFor(media.url) };
  return { ...view, src: fileUrl(media.path), variants: variantUrls(media.variants), mime: media.mime };
}

// The dashboard sees every field, with alt text in every language.
export function adminMediaView(media) {
  if (!media) return null;
  return {
    id: media.id,
    kind: media.kind,
    src: fileUrl(media.path),
    url: media.url,
    embedUrl: media.kind === 'EMBED' ? embedUrlFor(media.url) : null,
    variants: variantUrls(media.variants),
    width: media.width,
    height: media.height,
    sizeBytes: media.sizeBytes,
    mime: media.mime,
    alt: media.alt,
    createdAt: media.createdAt,
  };
}

// An item's or hotel's photos (ItemMedia / HotelMedia rows with their media), cover first.
export const orderedMedia = (links = []) =>
  [...links].sort((a, b) => Number(b.isCover) - Number(a.isCover) || a.sortOrder - b.sortOrder).map((link) => link.media);
