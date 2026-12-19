// Starting copy for the static home hero slider (HOME-01, decision D3). The frontend
// (P8) copies this into its own content files. `media` names a file in
// backend/src/db/seed/assets/; the frontend moves the image to public/.
export const slides = [
  {
    media: 'drive/matrouh-coast-1.jpg',
    title: { en: 'Summer starts in Marsa Matrouh', ar: 'الدلع له ناسه… واحنا أهل الدلع' },
    subtitle: {
      en: 'Turquoise sea, white beaches and everything you need for the perfect holiday.',
      ar: 'بحر فيروزي وشواطئ بيضا وكل اللي محتاجه لأحلى مصيف.',
    },
    ctaLabel: { en: 'Explore services', ar: 'شوف خدماتنا' },
    ctaHref: '/services',
  },
  {
    media: 'drive/lido-class-1.jpg',
    title: { en: 'Apartments by the sea', ar: 'شقق مصيفية قريبة من البحر' },
    subtitle: { en: 'Furnished apartments for families and friends, booked by the night.', ar: 'شقق مفروشة للعائلات والأصحاب، بالحجز بالليلة.' },
    ctaLabel: { en: 'Find an apartment', ar: 'اختار شقتك' },
    ctaHref: '/services/apartments',
  },
  {
    media: 'drive/safari-1.jpg',
    title: { en: 'A night in the desert', ar: 'سهرة سفاري في الصحرا' },
    subtitle: { en: 'Beach buggies, a Bedouin dinner and shows under the stars.', ar: 'بيتش باجي وعشا بدوي وعروض تحت النجوم.' },
    ctaLabel: { en: 'Book the safari', ar: 'احجز السفاري' },
    ctaHref: '/services/safari',
  },
  {
    media: 'drive/water-car-2.jpg',
    title: { en: 'Make waves', ar: 'العب على الموج' },
    subtitle: { en: 'Parasailing, water car and fun rides on the open sea.', ar: 'باراشوت وسيارة مائية والدوّارة في قلب البحر.' },
    ctaLabel: { en: 'Water sports', ar: 'الألعاب المائية' },
    ctaHref: '/services/water-games',
  },
  {
    media: 'drive/wawa-land-1.jpg',
    title: { en: 'A splash day for the family', ar: 'يوم أكوا بارك لكل العيلة' },
    subtitle: { en: 'Aqua park tickets for adults and kids.', ar: 'تذاكر أكوا بارك للكبار والأطفال.' },
    ctaLabel: { en: 'Get tickets', ar: 'احجز تذاكرك' },
    ctaHref: '/services/aqua-park',
  },
];
