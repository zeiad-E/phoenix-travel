// URL slugs: lowercase Latin letters and digits joined by single dashes, e.g. 'panorama-beach-502'.
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_LENGTH = 80;

// Suggests a slug from a (usually English) name. Text with no Latin letters gives '',
// so the dashboard asks the admin to type one.
export function slugify(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // accents: é → e
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_LENGTH)
    .replace(/^-+|-+$/g, '');
}

// The slug itself if free, else the first free of slug-2, slug-3, ... (`taken`: a Set of slugs).
export function nextFreeSlug(slug, taken) {
  if (!taken.has(slug)) return slug;
  for (let n = 2; ; n += 1) {
    const suffix = `-${n}`;
    const candidate = `${slug.slice(0, MAX_LENGTH - suffix.length).replace(/-+$/, '')}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
}
