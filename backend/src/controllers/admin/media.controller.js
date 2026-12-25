import * as mediaService from '../../services/media.service.js';
import { adminMediaView } from '../../views/media.view.js';

const libraryView = (media) => ({ ...adminMediaView(media), useCount: mediaService.usesOf(media) });
const linkView = (link) => ({ ...adminMediaView(link.media), isCover: link.isCover, sortOrder: link.sortOrder });

// GET /admin/media
export async function list(req, res) {
  const page = await mediaService.list(req.valid.query);
  res.json({ data: page.data.map(libraryView), meta: page.meta });
}

// POST /admin/media: a multipart `file`, or JSON { url } for a YouTube/Vimeo video.
export async function create(req, res) {
  const media = req.file ? await mediaService.upload(req.file) : await mediaService.createEmbed(req.valid.body);
  res.status(201).json({ media: libraryView(media) });
}

// PATCH /admin/media/:id
export async function update(req, res) {
  res.json({ media: libraryView(await mediaService.update(req.valid.params.id, req.valid.body)) });
}

// DELETE /admin/media/:id
export async function remove(req, res) {
  await mediaService.remove(req.valid.params.id);
  res.status(204).end();
}

// PUT /admin/items/:id/media and /admin/hotels/:id/media
export const setLinks = (owner) => async (req, res) => {
  const links = await mediaService.setLinks(owner, req.valid.params.id, req.valid.body.items);
  res.json({ data: links.map(linkView) });
};
