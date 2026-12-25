import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, rm } from 'node:fs/promises';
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

// The photo as WebP copies 480, 960 and 1600 px wide, upright, without metadata (EXIF and GPS
// are dropped) and never enlarged: a photo narrower than a size gets one copy at its own width
// instead. Returns the Media fields (the largest copy is `path`), or null when the file cannot be
// read as an image.
export async function storeImage(source, uploadDir) {
  const written = [];
  try {
    const meta = await sharp(source).metadata();
    const sideways = (meta.orientation ?? 1) >= 5; // EXIF orientations 5-8 swap width and height
    const fullWidth = sideways ? meta.height : meta.width;
    const largest = Math.min(fullWidth, IMAGE_WIDTHS.at(-1));
    const widths = [...IMAGE_WIDTHS.filter((width) => width < largest), largest];

    const { relDir, base } = await newLocation(uploadDir);
    const variants = {};
    let main;
    for (const width of widths) {
      const relPath = `${relDir}/${base}-${width}.webp`;
      const target = path.join(uploadDir, relPath);
      written.push(target);
      const info = await sharp(source).rotate().resize({ width }).webp({ quality: 80 }).toFile(target);
      variants[width] = relPath;
      main = { path: relPath, width: info.width, height: info.height, sizeBytes: info.size };
    }
    return { kind: 'IMAGE', mime: 'image/webp', variants, ...main };
  } catch {
    await Promise.all(written.map((file) => rm(file, { force: true })));
    return null;
  }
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
