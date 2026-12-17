// Loads the site's starting content (REQUIREMENTS §13) into the database named by DATABASE_URL.
// Run with `npm run db:seed` (or `npm run db:reset` for a clean start). Safe to run again:
// - Base data (languages, settings, the fixed pages) is ensured on every run: anything
//   missing is created, nothing existing is changed.
// - Starter content (categories, items, photos, hero slides, sample reviews) is loaded
//   only once per database. After that the dashboard owns it, so a later run never
//   brings back something the admin deleted.
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../prisma.js';
import { ensureAdmin } from './admin.js';
import { languages } from './data/languages.js';
import { settings } from './data/settings.js';
import { categories } from './data/categories.js';
import { items } from './data/items.js';
import { pages } from './data/pages.js';
import { slides } from './data/slides.js';
import { reviews, SAMPLE_NOTE } from './data/reviews.js';

const backendDir = fileURLToPath(new URL('../../../', import.meta.url));
const assetsDir = fileURLToPath(new URL('./assets/', import.meta.url));
const uploadDir = path.resolve(backendDir, process.env.UPLOAD_DIR ?? './uploads');
const manifest = JSON.parse(await readFile(path.join(assetsDir, 'manifest.json'), 'utf8'));

const STARTER_MARKER = 'system.starterContentSeededAt';

const createdCount = {};
const countCreated = (label) => {
  createdCount[label] = (createdCount[label] ?? 0) + 1;
};

// 'YYYY-MM-DD' -> Date at UTC midnight, the form Prisma stores in a @db.Date column.
const dateOnly = (value) => (value ? new Date(`${value}T00:00:00Z`) : null);

async function createIfMissing(model, where, data) {
  const existing = await prisma[model].findUnique({ where });
  if (existing) return existing;
  countCreated(model);
  return prisma[model].create({ data });
}

// Copies a seed asset into UPLOAD_DIR/seed/ and returns its Media id. Variants all point
// at the original until the upload pipeline (P4) produces real resized copies.
async function seedImage(file, alt = {}) {
  const meta = manifest[file];
  if (!meta) throw new Error(`Seed asset not in manifest.json: ${file}`);
  const relPath = `seed/${file}`;
  const target = path.join(uploadDir, relPath);
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(path.join(assetsDir, file), target);

  const id = `seed_${file.replace(/[^a-z0-9]+/gi, '_')}`;
  await createIfMissing('media', { id }, {
    id,
    kind: 'IMAGE',
    path: relPath,
    variants: { 480: relPath, 960: relPath, 1600: relPath },
    width: meta.width,
    height: meta.height,
    sizeBytes: meta.sizeBytes,
    mime: meta.mime,
    alt,
  });
  return id;
}

async function seedItem(item, categoryId) {
  if (await prisma.item.findUnique({ where: { slug: item.slug } })) return;
  const { category, media = [], priceRules = [], routes = [], timeSlots = [], availableFrom, availableTo, ...fields } = item;

  const mediaIds = [];
  for (const file of media) mediaIds.push(await seedImage(file, item.name));

  await prisma.item.create({
    data: {
      ...fields,
      categoryId,
      availableFrom: dateOnly(availableFrom),
      availableTo: dateOnly(availableTo),
      media: { create: mediaIds.map((mediaId, i) => ({ mediaId, sortOrder: i, isCover: i === 0 })) },
      priceRules: {
        create: priceRules.map((rule) => ({ ...rule, startDate: dateOnly(rule.startDate), endDate: dateOnly(rule.endDate) })),
      },
      routes: { create: routes.map((route, i) => ({ ...route, sortOrder: i })) },
      timeSlots: { create: timeSlots.map((slot, i) => ({ ...slot, sortOrder: i })) },
    },
  });
  countCreated('item');
}

async function seedBase() {
  for (const language of languages) {
    await createIfMissing('language', { code: language.code }, language);
  }
  for (const [key, value] of Object.entries(settings)) {
    await createIfMissing('setting', { key }, { key, value });
  }
  for (const page of pages) {
    await createIfMissing('page', { slug: page.slug }, page);
  }
}

async function seedStarterContent() {
  const categoryIds = {};
  for (const { cover, ...category } of categories) {
    const coverMediaId = cover ? await seedImage(cover, category.name) : null;
    const row = await createIfMissing('category', { slug: category.slug }, { ...category, coverMediaId });
    categoryIds[row.slug] = row.id;
  }

  for (const item of items) {
    await seedItem(item, categoryIds[item.category]);
  }

  for (const [i, { media, ...slide }] of slides.entries()) {
    const id = `seed_slide_${i + 1}`;
    const mediaId = await seedImage(media, slide.title);
    await createIfMissing('heroSlide', { id }, { ...slide, id, mediaId, sortOrder: i });
  }

  if (process.env.NODE_ENV === 'production') {
    console.log('NODE_ENV=production: sample reviews skipped.');
  } else {
    const itemIds = Object.fromEntries((await prisma.item.findMany({ select: { id: true, slug: true } })).map((it) => [it.slug, it.id]));
    for (const [i, { item, category, status = 'APPROVED', ...review }] of reviews.entries()) {
      const id = `seed_review_${i + 1}`;
      await createIfMissing('review', { id }, {
        ...review,
        id,
        status,
        itemId: item ? itemIds[item] : null,
        categoryId: category ? categoryIds[category] : null,
        internalNote: SAMPLE_NOTE,
        moderatedAt: status === 'PENDING' ? null : new Date(),
      });
    }
  }

  await prisma.setting.create({ data: { key: STARTER_MARKER, value: new Date().toISOString() } });
}

async function main() {
  await seedBase();

  const marker = await prisma.setting.findUnique({ where: { key: STARTER_MARKER } });
  if (marker) {
    console.log(`Starter content already loaded on ${marker.value}; skipped.`);
  } else {
    await seedStarterContent();
  }

  const { SEED_ADMIN_USERNAME: username, SEED_ADMIN_PASSWORD: password } = process.env;
  if (username && password) {
    const result = await ensureAdmin(prisma, username, password);
    console.log(`Admin "${username}": ${result}.`);
  }

  const summary = Object.entries(createdCount).map(([model, n]) => `${model} ${n}`).join(', ');
  console.log(`Seed finished. Created: ${summary || 'nothing (already seeded)'}.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
