import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { IMAGE_WIDTHS } from '../config/constants.js';

// No open-file cache: on Windows an open handle stops a temporary upload from being deleted.
sharp.cache({ files: 0 });

// Turns uploaded files into what the site serves. Takes the upload folder as an argument (no
// config import), so the seed script uses the same pipeline as the dashboard.

// A new, unguessable file name under <uploadDir>/yyyy/mm/.
async function newLocation(uploadDir) {
  const relDir = new Date().toISOString().slice(0, 7).replace('-', '/');
  await mkdir(path.join(uploadDir, relDir), { recursive: true });
  return { relDir, base: randomBytes(8).toString('hex') };
}

// Phone photos often have small oddities that every viewer ignores; sharp's default refuses them.
// Real damage, such as a file cut off halfway, is still refused.
const SHARP_OPTIONS = { failOn: 'error' };

// The photo's WebP copies in memory, smallest first, or null when the file cannot be read as an
// image.
async function webpCopies(source) {
  try {
    const meta = await sharp(source, SHARP_OPTIONS).metadata();
    const sideways = (meta.orientation ?? 1) >= 5; // EXIF orientations 5-8 swap width and height
    const fullWidth = sideways ? meta.height : meta.width;
    const largest = Math.min(fullWidth, IMAGE_WIDTHS.at(-1));
    const widths = [...IMAGE_WIDTHS.filter((width) => width < largest), largest];

    const copies = [];
    for (const width of widths) {
      copies.push(await sharp(source, SHARP_OPTIONS).rotate().resize({ width }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true }));
    }
    return copies;
  } catch {
    return null;
  }
}

// The photo as WebP copies 480, 960 and 1600 px wide, upright, without metadata (EXIF and GPS
// are dropped) and never enlarged: a photo narrower than a size gets one copy at its own width
// instead. Returns the Media fields (the largest copy is `path`), or null when the file cannot be
// read as an image. A storage problem (disk full, folder not writable) is thrown: it is ours to
// fix, not a bad photo.
export async function storeImage(source, uploadDir) {
  const copies = await webpCopies(source);
  if (!copies) return null;

  const { relDir, base } = await newLocation(uploadDir);
  const written = [];
  const variants = {};
  let main;
  try {
    for (const { data, info } of copies) {
      const relPath = `${relDir}/${base}-${info.width}.webp`;
      const target = path.join(uploadDir, relPath);
      written.push(target);
      await writeFile(target, data);
      variants[info.width] = relPath;
      main = { path: relPath, width: info.width, height: info.height, sizeBytes: info.size };
    }
  } catch (err) {
    await Promise.allSettled(written.map((file) => rm(file, { force: true })));
    throw err;
  }
  return { kind: 'IMAGE', mime: 'image/webp', variants, ...main };
}

// A video, stored as it came. Returns the Media fields.
export async function storeVideo(source, { ext, mime, sizeBytes }, uploadDir) {
  const { relDir, base } = await newLocation(uploadDir);
  const relPath = `${relDir}/${base}.${ext}`;
  await copyFile(source, path.join(uploadDir, relPath));
  return { kind: 'VIDEO', mime, path: relPath, variants: {}, sizeBytes };
}

// Deletes a media's files. Paths come from the database, but are still kept inside uploadDir.
export async function removeFiles(media, uploadDir) {
  const root = path.resolve(uploadDir);
  const relPaths = new Set([media.path, ...Object.values(media.variants ?? {})].filter(Boolean));
  for (const relPath of relPaths) {
    const file = path.resolve(root, relPath);
    if (file.startsWith(root + path.sep)) await rm(file, { force: true });
  }
}
