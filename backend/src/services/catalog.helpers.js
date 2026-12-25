import { badRequest, conflict } from '../utils/httpError.js';
import { nextFreeSlug, slugify } from '../utils/slug.js';
import * as mediaModel from '../models/media.model.js';

// Helpers shared by the catalog services.

export const invalid = (details) => badRequest('VALIDATION_FAILED', 'Some fields are invalid.', details);
export const slugTaken = () => conflict('SLUG_TAKEN', 'This slug is already used. Choose another one.');
export const isUniqueViolation = (err) => err?.code === 'P2002';

// The slug for a new record: the one the admin typed (409 if taken), else one made from the
// English name, numbered when needed (desert-safari, desert-safari-2, ...).
export async function slugForNew({ requested, name, slugsStartingWith }) {
  if (requested) {
    if ((await slugsStartingWith(requested)).has(requested)) throw slugTaken();
    return requested;
  }
  const base = slugify(name?.en);
  if (!base) throw invalid([{ path: 'body.slug', message: 'is required: the English name has no Latin letters to make one from' }]);
  return nextFreeSlug(base, await slugsStartingWith(base));
}

// 400 when a referenced media id does not exist.
export async function checkMediaExists(mediaId, path) {
  if (!mediaId) return;
  if (!(await mediaModel.existingIds([mediaId])).has(mediaId)) throw invalid([{ path, message: 'no media with this id' }]);
}
