import { z } from 'zod';
import { embedUrlFor } from '../views/media.view.js';
import { PageQuery, idSchema, optionalText } from './common.validators.js';

const VIDEO_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'vimeo.com', 'www.vimeo.com']);

// An https YouTube or Vimeo link to one video.
const videoUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && VIDEO_HOSTS.has(url.hostname) && embedUrlFor(value) !== null;
    } catch {
      return false;
    }
  }, 'must be an https link to a YouTube or Vimeo video');

export const MEDIA_KINDS = ['IMAGE', 'VIDEO', 'EMBED'];

export const CreateEmbedBody = z.object({ url: videoUrl, alt: optionalText(300).optional() });

export const UpdateMediaBody = z.object({ alt: optionalText(300) });

export const MediaQuery = PageQuery.extend({ kind: z.enum(MEDIA_KINDS).optional() });

// PUT /admin/items/:id/media and /admin/hotels/:id/media: the whole ordered list.
export const MediaLinksBody = z.object({
  items: z
    .array(z.object({ mediaId: idSchema, isCover: z.boolean().optional() }))
    .max(50)
    .superRefine((links, ctx) => {
      const seen = new Set();
      links.forEach((link, i) => {
        if (seen.has(link.mediaId)) ctx.addIssue({ code: 'custom', path: [i, 'mediaId'], message: 'is listed twice' });
        seen.add(link.mediaId);
      });
      if (links.filter((link) => link.isCover).length > 1) ctx.addIssue({ code: 'custom', message: 'only one photo can be the cover' });
    }),
});
