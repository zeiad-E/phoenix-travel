import { localize } from '../utils/localized.js';

// What the sender gets back. The honeypot answers with the same body, so a bot cannot tell.
export const SUBMITTED_REVIEW = Object.freeze({ review: { status: 'PENDING' } });

const publicRef = (row, lang) => (row ? { slug: row.slug, name: localize(row.name, lang) } : null);

// Never the email, the IP hash or the internal note. The text stays in the language it was
// written in (REV-08); only the item's and category's names are localized.
export const publicReviewView = (review, lang) => ({
  id: review.id,
  name: review.name,
  country: review.country,
  rating: review.rating,
  comment: review.comment,
  featured: review.featured,
  reply: review.reply,
  repliedAt: review.repliedAt,
  item: publicRef(review.item, lang),
  category: publicRef(review.category, lang),
  createdAt: review.createdAt,
});

const adminRef = (row) => (row ? { id: row.id, slug: row.slug, name: row.name } : null);

export const adminReviewView = (review) => ({
  id: review.id,
  status: review.status,
  featured: review.featured,
  name: review.name,
  country: review.country,
  email: review.email,
  rating: review.rating,
  comment: review.comment,
  reply: review.reply,
  repliedAt: review.repliedAt,
  item: adminRef(review.item),
  category: adminRef(review.category),
  internalNote: review.internalNote,
  moderatedAt: review.moderatedAt,
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
});
