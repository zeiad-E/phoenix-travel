import { rm } from 'node:fs/promises';
import { fileTypeFromFile } from 'file-type';
import { MAX_IMAGE_UPLOAD_BYTES } from '../config/constants.js';
import { config } from '../config/env.js';
import * as itemModel from '../models/item.model.js';
import * as hotelModel from '../models/hotel.model.js';
import * as mediaModel from '../models/media.model.js';
import { transaction } from '../models/transaction.js';
import { HttpError, conflict, notFound, tooLarge } from '../utils/httpError.js';
import { pageArgs } from '../utils/pagination.js';
import { removeFiles, storeImage, storeVideo } from './imagePipeline.js';
import { invalid } from './catalog.helpers.js';

// The media library: photos, videos and YouTube/Vimeo links, and the photo lists of items and
// hotels.

const IMAGE_TYPES = new Set(['jpg', 'png', 'webp', 'avif']);
const VIDEO_TYPES = new Set(['mp4', 'webm']);

const unsupported = (message = 'Upload a JPEG, PNG, WebP or AVIF photo, or an MP4 or WebM video.') =>
  new HttpError(415, 'UNSUPPORTED_MEDIA', message);
const mediaNotFound = () => notFound('MEDIA_NOT_FOUND', 'This media does not exist.');
// How many items, hotels and category covers use the media.
export const usesOf = (media) => media._count.items + media._count.hotels + media._count.categories;

// An uploaded file (req.file from the upload middleware). Its type comes from its first bytes,
// never from its name or the browser's claim. The temporary file is always deleted.
export async function upload(file) {
  try {
    const type = await fileTypeFromFile(file.path);
    if (type && IMAGE_TYPES.has(type.ext)) {
      if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
        throw tooLarge('FILE_TOO_LARGE', `Photos can be up to ${MAX_IMAGE_UPLOAD_BYTES / 1024 / 1024} MB.`);
      }
      const stored = await storeImage(file.path, config.uploadDir);
      if (!stored) throw unsupported('This file could not be read as a photo.');
      return mediaModel.create(stored);
    }
    if (type && VIDEO_TYPES.has(type.ext)) {
      return mediaModel.create(await storeVideo(file.path, { ext: type.ext, mime: type.mime, sizeBytes: file.size }, config.uploadDir));
    }
    throw unsupported();
  } finally {
    await rm(file.path, { force: true });
  }
}

export const createEmbed = ({ url, alt }) => mediaModel.create({ kind: 'EMBED', url, alt });

export async function list({ kind, page, pageSize }) {
  const [data, total] = await mediaModel.list({ kind, ...pageArgs({ page, pageSize }) });
  return { data, meta: { page, pageSize, total } };
}

export async function update(id, changes) {
  if (!(await mediaModel.findById(id))) throw mediaNotFound();
  return mediaModel.update(id, changes);
}

// Only media nothing uses can be deleted (remove it from its items, hotels and category covers
// first); its files go with it.
export async function remove(id) {
  const media = await mediaModel.findById(id);
  if (!media) throw mediaNotFound();
  if (usesOf(media) > 0) throw conflict('MEDIA_IN_USE', 'This media is used by an item, hotel or category. Remove it from there first.');
  await mediaModel.remove(id);
  await removeFiles(media, config.uploadDir);
}

// ── Photo lists ──────────────────────────────────────────────────────────────────────────

const OWNERS = {
  item: { find: (id) => itemModel.findWithMode(id), missing: () => notFound('ITEM_NOT_FOUND', 'This item does not exist.') },
  hotel: { find: (id) => hotelModel.findById(id), missing: () => notFound('HOTEL_NOT_FOUND', 'This hotel does not exist.') },
};

// Replaces an item's or hotel's photos with `items`, in that order. One is the cover: the one
// marked, else the first.
export async function setLinks(owner, ownerId, items) {
  if (!(await OWNERS[owner].find(ownerId))) throw OWNERS[owner].missing();
  const existing = await mediaModel.existingIds(items.map((link) => link.mediaId));
  const problems = items.flatMap((link, i) => (existing.has(link.mediaId) ? [] : [{ path: `body.items.${i}.mediaId`, message: 'no media with this id' }]));
  if (problems.length) throw invalid(problems);

  const coverIndex = Math.max(0, items.findIndex((link) => link.isCover));
  const links = items.map((link, i) => ({ mediaId: link.mediaId, sortOrder: i, isCover: i === coverIndex }));
  await transaction((tx) => mediaModel.replaceLinks(owner, ownerId, links, tx));
  return mediaModel.listLinks(owner, ownerId);
}
