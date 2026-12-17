// SAMPLE reviews for local development only. They are not from real guests:
// the seed skips them when NODE_ENV=production, and every one is tagged in
// internalNote so it can be found and deleted.
export const SAMPLE_NOTE = 'SAMPLE: development data, not a real guest. Delete before launch.';

export const reviews = [
  { name: 'Sample Guest A', country: 'DE', rating: 5, item: 'yacht-day-trip', comment: 'Sample review: a lovely day on the yacht, friendly crew and great swimming stops.' },
  { name: 'Sample Guest B', country: 'GB', rating: 5, item: 'desert-safari-bedouin-dinner', comment: 'Sample review: the safari night was the highlight of our trip.' },
  { name: 'Sample Guest C', country: 'IT', rating: 4, item: 'lido-class-apartment-7', comment: 'Sample review: clean apartment, easy check-in, close to the beach.' },
  { name: 'ضيف تجريبي د', country: 'EG', rating: 5, category: 'apartments', comment: 'تقييم تجريبي: شركة محترمة جدا والتعامل كان ممتاز.' },
  { name: 'ضيف تجريبي هـ', country: 'SA', rating: 5, item: 'wawa-land', comment: 'تقييم تجريبي: الأولاد انبسطوا جدا والحجز كان سهل.' },
  { name: 'ضيف تجريبي و', country: 'KW', rating: 4, item: 'parasailing', comment: 'تقييم تجريبي: تجربة الباراشوت كانت حلوة جدا.' },
  { name: 'Sample Guest G', country: 'FR', rating: 3, status: 'PENDING', comment: 'Sample pending review waiting for moderation.' },
  { name: 'ضيف تجريبي ح', country: 'EG', rating: 5, status: 'PENDING', item: 'taxi', comment: 'تقييم تجريبي في انتظار المراجعة.' },
];
