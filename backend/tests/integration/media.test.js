import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { MAX_VIDEO_UPLOAD_BYTES } from '../../src/config/constants.js';
import { config } from '../../src/config/env.js';
import { storeImage } from '../../src/services/imagePipeline.js';
import { prisma, resetData } from '../setup/db.js';
import { createAdmin, login, lt, makeCategory, makeHotel, makeImage, makeItem } from '../setup/fixtures.js';

// A temporary folder of this run's own, set before the app loads, so a test can see what an
// upload leaves behind.
const tmpDir = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const dir = mkdtempSync(`${tmpdir()}/phoenix-media-test-`);
  for (const name of ['TEMP', 'TMP', 'TMPDIR']) process.env[name] = dir;
  return dir;
});
// The real file functions, but a test can make one call fail as a full disk would.
vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, mkdir: vi.fn(real.mkdir), writeFile: vi.fn(real.writeFile) };
});
const diskFull = () => Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });

const ADMIN = '/api/v1/admin/media';
let app;
let session;

beforeEach(async () => {
  await resetData();
  app = createApp();
  await createAdmin('owner');
  session = await login(app, 'owner');
});
afterAll(async () => {
  await rm(config.uploadDir, { recursive: true, force: true });
  await rm(tmpDir, { recursive: true, force: true });
  await prisma.$disconnect();
});

const photo = (width, height, format = 'jpeg') =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 40 } } })[format]().toBuffer();
const upload = (buffer, filename = 'photo.jpg', contentType = 'image/jpeg') =>
  request(app).post(ADMIN).set('Cookie', session.accessCookie).attach('file', buffer, { filename, contentType });
const admin = {
  get: (url) => request(app).get(url).set('Cookie', session.accessCookie),
  post: (url, body) => request(app).post(url).set('Cookie', session.accessCookie).send(body),
  put: (url, body) => request(app).put(url).set('Cookie', session.accessCookie).send(body),
  patch: (url, body) => request(app).patch(url).set('Cookie', session.accessCookie).send(body),
  delete: (url) => request(app).delete(url).set('Cookie', session.accessCookie),
};
const onDisk = (relPath) => path.join(config.uploadDir, relPath);
const metadataOf = async (file) => sharp(await readFile(file)).metadata();

describe('image uploads', () => {
  it('image upload creates 3 webp variants', async () => {
    const res = await upload(await photo(2000, 1500));
    expect(res.status).toBe(201);
    const { media } = res.body;
    expect(media).toMatchObject({ kind: 'IMAGE', mime: 'image/webp', width: 1600, height: 1200 });
    expect(Object.keys(media.variants)).toEqual(['480', '960', '1600']);
    expect(media.src).toMatch(/^\/uploads\/\d{4}\/\d{2}\/[a-z0-9]+-1600\.webp$/);
    for (const [width, src] of Object.entries(media.variants)) {
      const file = onDisk(src.replace('/uploads/', ''));
      const meta = await metadataOf(file);
      expect(meta).toMatchObject({ format: 'webp', width: Number(width) });
    }
    // The file is served.
    expect((await request(app).get(media.src)).status).toBe(200);
  });

  it('turns photos upright and strips their metadata', async () => {
    const sideways = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#888' } })
      .jpeg()
      .withMetadata({ orientation: 6, exif: { IFD0: { Copyright: 'Someone' } } })
      .toBuffer();
    const { media } = (await upload(sideways)).body;
    expect(media).toMatchObject({ width: 800, height: 1200 });
    expect(Object.keys(media.variants)).toEqual(['480', '800']);
    const meta = await metadataOf(onDisk(media.src.replace('/uploads/', '')));
    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
  });

  it('never enlarges a small image', async () => {
    const { media } = (await upload(await photo(300, 200, 'png'), 'logo.png', 'image/png')).body;
    expect(Object.keys(media.variants)).toEqual(['300']);
    expect(media).toMatchObject({ width: 300, height: 200 });
  });

  it('upload over limit returns 413 FILE_TOO_LARGE', async () => {
    const big = Buffer.alloc(10 * 1024 * 1024 + 1);
    big.set([0xff, 0xd8, 0xff, 0xe0]); // a JPEG's first bytes
    const res = await upload(big);
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(await prisma.media.count()).toBe(0);
  });

  it('exe renamed .jpg → 415 UNSUPPORTED_MEDIA', async () => {
    const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(2000)]);
    for (const [buffer, name, type] of [[exe, 'photo.jpg', 'image/jpeg'], [Buffer.from('just text'), 'notes.png', 'image/png']]) {
      const res = await upload(buffer, name, type);
      expect(res.status, name).toBe(415);
      expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA');
    }
    // A real image format the site does not take (GIF).
    expect((await upload(await photo(50, 50, 'gif'), 'a.gif', 'image/gif')).status).toBe(415);
    expect(await prisma.media.count()).toBe(0);
  });

  it('a file that only looks like an image → 415', async () => {
    const broken = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(500)]);
    expect((await upload(broken, 'broken.png', 'image/png')).status).toBe(415);
  });

  it('accepts a photo with harmless oddities, as some phones write them', async () => {
    const jpeg = await photo(800, 600);
    // Stray bytes between two segments: after the first one (SOI is 2 bytes, then marker + length).
    const firstEnd = 4 + jpeg.readUInt16BE(4);
    const strayBytes = Buffer.concat([jpeg.subarray(0, firstEnd), Buffer.from([0, 0, 0]), jpeg.subarray(firstEnd)]);
    // Odd scan parameters: the last 3 bytes of the SOS header should be 0, 63, 0 here.
    const oddScan = Buffer.from(jpeg);
    const sos = oddScan.indexOf(Buffer.from([0xff, 0xda]));
    oddScan[sos + 2 + oddScan.readUInt16BE(sos + 2) - 2] = 0;

    for (const [name, buffer] of Object.entries({ strayBytes, oddScan })) {
      await expect(sharp(buffer).toBuffer(), name).rejects.toThrow(); // sharp's default refuses it
      expect((await upload(buffer)).status, name).toBe(201);
    }
  });

  it('a photo cut off halfway → 415', async () => {
    const jpeg = await photo(800, 600);
    const res = await upload(jpeg.subarray(0, Math.floor(jpeg.length * 0.6)));
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA');
  });

  it('a full disk is our error (500), not a bad photo', async () => {
    mkdir.mockRejectedValueOnce(diskFull());
    const res = await upload(await photo(800, 600));
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(await prisma.media.count()).toBe(0);
  });

  it('a disk that fills up halfway leaves no copies behind', async () => {
    const uploadDir = path.join(tmpDir, 'uploads');
    writeFile.mockImplementationOnce(writeFile.getMockImplementation()).mockRejectedValueOnce(diskFull());
    await expect(storeImage(await photo(800, 600), uploadDir)).rejects.toThrow('ENOSPC');
    const left = await readdir(uploadDir, { recursive: true, withFileTypes: true });
    expect(left.filter((entry) => entry.isFile())).toEqual([]);
  });
});

describe('videos and links', () => {
  it('stores an MP4 as it is', async () => {
    const mp4 = Buffer.concat([Buffer.from('000000186674797069736f6d0000020069736f6d6d703431', 'hex'), Buffer.alloc(1000)]);
    const res = await upload(mp4, 'clip.mp4', 'video/mp4');
    expect(res.status).toBe(201);
    expect(res.body.media).toMatchObject({ kind: 'VIDEO', mime: 'video/mp4', sizeBytes: mp4.length });
    expect(res.body.media.src).toMatch(/\.mp4$/);
    expect(existsSync(onDisk(res.body.media.src.replace('/uploads/', '')))).toBe(true);
  });

  it('video over the limit → 413 FILE_TOO_LARGE, with no temporary file left', async () => {
    const res = await upload(Buffer.alloc(MAX_VIDEO_UPLOAD_BYTES + 1), 'clip.mp4', 'video/mp4');
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(await readdir(path.join(os.tmpdir(), 'phoenix-upload-tmp'))).toEqual([]);
    expect(await prisma.media.count()).toBe(0);
  });

  it('youtube url stored as EMBED', async () => {
    const res = await admin.post(ADMIN, { url: 'https://youtu.be/dQw4w9WgXcQ', alt: lt('Safari video', 'فيديو السفاري') });
    expect(res.status).toBe(201);
    expect(res.body.media).toMatchObject({
      kind: 'EMBED',
      url: 'https://youtu.be/dQw4w9WgXcQ',
      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      alt: { en: 'Safari video', ar: 'فيديو السفاري' },
      src: null,
    });
    for (const url of ['https://example.com/video', 'http://youtu.be/dQw4w9WgXcQ', 'not a url']) {
      expect((await admin.post(ADMIN, { url })).status, url).toBe(400);
    }
    expect((await admin.post(ADMIN, {})).status).toBe(400);
  });
});

describe('the media library', () => {
  it('lists media by kind, a page at a time, and edits alt text', async () => {
    const a = await makeImage();
    await makeImage();
    await prisma.media.create({ data: { kind: 'EMBED', url: 'https://vimeo.com/76979871' } });

    const images = await admin.get(`${ADMIN}?kind=IMAGE&pageSize=1`);
    expect(images.body.meta).toEqual({ page: 1, pageSize: 1, total: 2 });
    expect(images.body.data).toHaveLength(1);
    expect((await admin.get(`${ADMIN}?kind=EMBED`)).body.data[0]).toMatchObject({ kind: 'EMBED', useCount: 0 });

    const edited = await admin.patch(`${ADMIN}/${a.id}`, { alt: lt('Sea view', 'إطلالة على البحر') });
    expect(edited.status).toBe(200);
    expect(edited.body.media.alt).toEqual({ en: 'Sea view', ar: 'إطلالة على البحر' });
    expect((await admin.patch(`${ADMIN}/nope`, { alt: lt('x') })).status).toBe(404);
  });

  it('MEDIA_IN_USE', async () => {
    const image = await makeImage();
    const item = await makeItem(await makeCategory());
    await prisma.itemMedia.create({ data: { itemId: item.id, mediaId: image.id } });
    const res = await admin.delete(`${ADMIN}/${image.id}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MEDIA_IN_USE');

    const cover = await makeImage();
    await makeCategory({ coverMediaId: cover.id });
    expect((await admin.delete(`${ADMIN}/${cover.id}`)).body.error.code).toBe('MEDIA_IN_USE');
  });

  it('deleting unused media removes its files', async () => {
    const { media } = (await upload(await photo(1000, 600))).body;
    const files = Object.values(media.variants).map((src) => onDisk(src.replace('/uploads/', '')));
    expect(files.every(existsSync)).toBe(true);
    expect((await admin.delete(`${ADMIN}/${media.id}`)).status).toBe(204);
    expect(files.some(existsSync)).toBe(false);
    expect(await prisma.media.count()).toBe(0);
  });
});

describe('item and hotel photos', () => {
  it('sets an item photo order and cover', async () => {
    const [a, b, c] = [await makeImage(), await makeImage(), await makeImage()];
    const item = await makeItem(await makeCategory(), { slug: 'apt' });
    const url = `/api/v1/admin/items/${item.id}/media`;

    const res = await admin.put(url, { items: [{ mediaId: a.id }, { mediaId: b.id, isCover: true }, { mediaId: c.id }] });
    expect(res.status).toBe(200);
    expect(res.body.data.map((m) => [m.id, m.isCover, m.sortOrder])).toEqual([[a.id, false, 0], [b.id, true, 1], [c.id, false, 2]]);
    expect((await request(app).get('/api/v1/items/apt')).body.item.media.map((m) => m.id)).toEqual([b.id, a.id, c.id]);

    // Replacing the list drops photos left out; with no cover marked, the first is the cover.
    const again = await admin.put(url, { items: [{ mediaId: c.id }] });
    expect(again.body.data.map((m) => [m.id, m.isCover])).toEqual([[c.id, true]]);
    expect((await admin.put(url, { items: [] })).body.data).toEqual([]);
  });

  it('refuses unknown media, repeats and two covers', async () => {
    const [a, b] = [await makeImage(), await makeImage()];
    const item = await makeItem(await makeCategory());
    const url = `/api/v1/admin/items/${item.id}/media`;
    for (const items of [
      [{ mediaId: 'no-such-media' }],
      [{ mediaId: a.id }, { mediaId: a.id }],
      [{ mediaId: a.id, isCover: true }, { mediaId: b.id, isCover: true }],
    ]) {
      expect((await admin.put(url, { items })).status, JSON.stringify(items)).toBe(400);
    }
    expect((await admin.put('/api/v1/admin/items/no-such-item/media', { items: [] })).status).toBe(404);
  });

  it('sets hotel photos the same way', async () => {
    const [a, b] = [await makeImage(), await makeImage()];
    const hotel = await makeHotel({ slug: 'beach' });
    const res = await admin.put(`/api/v1/admin/hotels/${hotel.id}/media`, { items: [{ mediaId: a.id }, { mediaId: b.id, isCover: true }] });
    expect(res.status).toBe(200);
    expect((await request(app).get('/api/v1/hotels/beach')).body.hotel.media.map((m) => m.id)).toEqual([b.id, a.id]);
  });
});
