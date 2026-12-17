// Launch items. All prices are placeholders (REQUIREMENTS §13.1); the admin sets
// real prices from the dashboard. Apartment details are starting values for the
// admin to confirm. `media` names files in ../assets, cover first.
// `details` follows the per-mode shapes in IMPLEMENTATION_PLAN P4-T4. Amenity keys are
// translated by the frontend; the lists below are what the Drive photos show.

const SEASON_2027 = { availableFrom: '2027-06-01', availableTo: '2027-10-01' };
const AUGUST_2027 = { startDate: '2027-08-01', endDate: '2027-09-01', price: '1100.00', label: 'August high season' };

const apartment = ({ slug, name, building, floor, apartmentNo, basePrice, media, amenities, view }) => ({
  slug,
  category: 'apartments',
  priceUnit: 'PER_NIGHT',
  basePrice,
  stockQuantity: 1,
  minNights: 1,
  checkInTime: '09:00',
  checkOutTime: '09:00',
  ...SEASON_2027,
  name,
  summary: {
    en: `Furnished summer apartment in ${building.en}, floor ${floor}.`,
    ar: `شقة مصيفية مفروشة في ${building.ar}، الدور ${floor}.`,
  },
  description: {
    en: `A comfortable, fully furnished apartment in ${building.en}, Marsa Matrouh. Living room, bedrooms, kitchen and balcony, ready for families and friends. Hand-over is at 9:00 AM.`,
    ar: `شقة مريحة ومفروشة بالكامل في ${building.ar} بمرسى مطروح. ريسبشن وغرف نوم ومطبخ وبلكونة، جاهزة للعائلات والأصحاب. الاستلام الساعة 9 الصبح.`,
  },
  address: { en: `${building.en}, Marsa Matrouh`, ar: `${building.ar}، مرسى مطروح` },
  details: {
    building,
    ...(apartmentNo && { apartmentNo }),
    floor,
    rooms: 2,
    beds: 4,
    bathrooms: 1,
    maxGuests: 6,
    ...(view && { view }),
    amenities,
  },
  priceRules: [AUGUST_2027],
  media,
});

const vehicle = ({ slug, name, seats, luggage, prices, sortOrder }) => ({
  slug,
  category: 'transportation',
  priceUnit: 'PER_VEHICLE',
  basePrice: null,
  sortOrder,
  name,
  summary: {
    en: `Up to ${seats} passengers, private ride with driver.`,
    ar: `حتى ${seats} ركاب، مشوار خاص بسواق.`,
  },
  description: {
    en: 'Private transfer with a local driver. The price is per vehicle, not per person.',
    ar: 'توصيل خاص مع سواق من مطروح. السعر للعربية كلها مش للفرد.',
  },
  details: { seats, luggage },
  routes: [
    {
      from: { en: 'Marsa Matrouh city', ar: 'مدينة مرسى مطروح' },
      to: { en: 'Agiba Beach', ar: 'شاطئ عجيبة' },
      price: prices[0],
      roundTripPrice: prices[1],
    },
    {
      from: { en: 'El Alamein Airport', ar: 'مطار العلمين' },
      to: { en: 'Marsa Matrouh', ar: 'مرسى مطروح' },
      price: prices[2],
    },
    {
      from: { en: 'Alexandria', ar: 'الإسكندرية' },
      to: { en: 'Marsa Matrouh', ar: 'مرسى مطروح' },
      price: prices[3],
    },
  ],
});

export const items = [
  apartment({
    slug: 'panorama-beach-apartment-502',
    name: { en: 'Panorama Beach, Apartment 502', ar: 'بانوراما بيتش، شقة 502' },
    building: { en: 'Panorama Beach', ar: 'بانوراما بيتش' },
    floor: 5,
    apartmentNo: '502',
    basePrice: '600.00',
    amenities: ['kitchen', 'fridge', 'tv', 'fan', 'balcony'],
    media: [1, 2, 3, 4, 5].map((n) => `drive/panorama-beach-${n}.jpg`),
  }),
  apartment({
    slug: 'lido-class-apartment-7',
    name: { en: 'Lido Class, Apartment 7', ar: 'الليدو كلاس، شقة 7' },
    building: { en: 'Lido Class', ar: 'الليدو كلاس' },
    floor: 4,
    apartmentNo: '7',
    basePrice: '700.00',
    view: 'sea',
    amenities: ['kitchen', 'fridge', 'tv', 'air-conditioning', 'balcony'],
    media: [1, 2, 3, 4, 5].map((n) => `drive/lido-class-${n}.jpg`),
  }),
  apartment({
    slug: 'green-building-floor-5',
    name: { en: 'Green Building, 5th Floor', ar: 'العمارة الخضرا، الدور الخامس' },
    building: { en: 'Green Building', ar: 'العمارة الخضرا' },
    floor: 5,
    basePrice: '800.00',
    amenities: ['kitchen', 'fridge', 'tv', 'fan', 'washing-machine', 'balcony'],
    media: [1, 2, 3, 4, 5].map((n) => `drive/green-building-${n}.jpg`),
  }),

  vehicle({ slug: 'taxi', sortOrder: 1, name: { en: 'Taxi', ar: 'تاكسي' }, seats: 4, luggage: 2, prices: ['150.00', '270.00', '1800.00', '2500.00'] }),
  vehicle({ slug: 'small-car', sortOrder: 2, name: { en: 'Private Car', ar: 'عربية ملاكي' }, seats: 4, luggage: 3, prices: ['200.00', '360.00', '2000.00', '2800.00'] }),
  vehicle({ slug: 'tonaya', sortOrder: 3, name: { en: 'Tonaya (Small Minibus)', ar: 'تونية' }, seats: 7, luggage: 5, prices: ['300.00', '540.00', '2800.00', '3800.00'] }),
  vehicle({ slug: 'microbus', sortOrder: 4, name: { en: 'Microbus', ar: 'ميكروباص' }, seats: 14, luggage: 10, prices: ['450.00', '800.00', '3500.00', '4800.00'] }),
  vehicle({ slug: 'large-bus', sortOrder: 5, name: { en: 'Large Bus', ar: 'أتوبيس كبير' }, seats: 45, luggage: 40, prices: ['1000.00', '1800.00', '7000.00', '9000.00'] }),

  {
    slug: 'yacht-day-trip',
    category: 'yacht-trips',
    priceUnit: 'PER_PERSON',
    basePrice: null,
    whatsappOnly: true,
    featured: true,
    name: { en: 'Yacht Day Trip', ar: 'رحلة اليخت' },
    summary: {
      en: "A full day on the Mediterranean with swimming stops at Matrouh's best beaches.",
      ar: 'يوم كامل في البحر المتوسط مع وقفات سباحة عند أحلى شواطئ مطروح.',
    },
    description: {
      en: 'Sail along the coast of Marsa Matrouh, swim in clear turquoise water, enjoy a buffet and music on board, and take home photos of the day. Times and prices change with the season: message us on WhatsApp to book.',
      ar: 'لف ساحل مرسى مطروح باليخت، انزل اسبح في المية الفيروزي، واستمتع بالبوفيه والمزيكا والتصوير. المواعيد والأسعار بتتغير حسب الموسم: كلمنا على واتساب واحجز.',
    },
    included: {
      en: ['Open buffet', 'Parasailing', 'DJ and music', 'Photography', 'Swimming stops at the best beaches'],
      ar: ['بوفيه مفتوح', 'باراشوت', 'دي جي ومزيكا', 'تصوير', 'وقفات سباحة عند أحلى الشواطئ'],
    },
    media: ['drive/yacht-1.jpg'],
  },

  {
    slug: 'desert-safari-bedouin-dinner',
    category: 'safari',
    priceUnit: 'PER_PERSON',
    basePrice: '900.00',
    childPrice: '600.00',
    capacity: 40,
    featured: true,
    ...SEASON_2027,
    name: { en: 'Desert Safari & Bedouin Dinner', ar: 'سفاري وعشاء بدوي' },
    summary: {
      en: 'Beach buggy ride, Bedouin camp, abu-mardam dinner and evening shows.',
      ar: 'بيتش باجي ومخيم بدوي وعشا أبو مردم وسهرة عروض.',
    },
    description: {
      en: 'Leave the city behind for a night in the desert. Ride a beach buggy across the dunes, settle into a Bedouin camp, share a traditional abu-mardam dinner cooked under the sand, then stay for the fire show and live entertainment.',
      ar: 'سيب المدينة وتعالى سهرة في الصحرا. اركب بيتش باجي على الكثبان، اقعد قعدة بدوي، كل عشا أبو مردم متسوي تحت الرمل، وكمّل السهرة مع عرض النار والعروض الحية.',
    },
    included: {
      en: ['Transport', 'Camp entry fees', 'Beach buggy', 'Bedouin abu-mardam dinner', 'Water, tea and zarda', 'Tents and Bedouin seating', 'Fire show', 'Africano show', "Clown and kids' activities"],
      ar: ['الانتقالات', 'رسوم دخول المخيم', 'بيتش باجي', 'عشاء بدوي أبو مردم', 'مياه وشاي وزردة', 'خيام وقعدة بدوي', 'عرض النار', 'عرض أفريكانو', 'مهرج وأنشطة للأطفال'],
    },
    details: { durationMinutes: 300, meetingPoint: { en: 'Pickup from your hotel or apartment', ar: 'نعدي عليك في الفندق أو الشقة' } },
    timeSlots: [{ startTime: '19:00' }],
    media: ['drive/safari-1.jpg', 'drive/safari-2.jpg', 'drive/safari-3.jpg'],
  },

  {
    slug: 'parasailing',
    category: 'water-games',
    priceUnit: 'PER_RIDE',
    basePrice: '500.00',
    featured: true,
    sortOrder: 1,
    ...SEASON_2027,
    name: { en: 'Parasailing', ar: 'باراشوت' },
    summary: { en: 'Fly high above the sea, towed by a speedboat.', ar: 'طير فوق البحر ورا اللانش.' },
    description: {
      en: 'See the whole coastline from the sky. Safety equipment and a trained crew are included.',
      ar: 'شوف الساحل كله من فوق. معدات الأمان وطاقم مدرّب معاك.',
    },
    details: { durationMinutes: 10, minAge: 8 },
    media: ['drive/parasailing-1.jpg'],
  },
  {
    slug: 'water-car',
    category: 'water-games',
    priceUnit: 'PER_RIDE',
    basePrice: '400.00',
    sortOrder: 2,
    ...SEASON_2027,
    name: { en: 'Water Car', ar: 'سيارة مائية' },
    summary: { en: 'Drive a car across the waves.', ar: 'سوق عربية فوق الموج.' },
    description: {
      en: 'A fun ride for two on the open water, with a guide nearby.',
      ar: 'لعبة لاتنين فوق المية ومعاك مرشد قريب منك.',
    },
    details: { durationMinutes: 15, minAge: 12 },
    media: ['drive/water-car-1.jpg', 'drive/water-car-2.jpg'],
  },
  {
    slug: 'rotating-ride',
    category: 'water-games',
    priceUnit: 'PER_RIDE',
    basePrice: '150.00',
    sortOrder: 3,
    ...SEASON_2027,
    name: { en: 'Rotating Ride', ar: 'الدوّارة' },
    summary: { en: 'Spin across the water with your friends.', ar: 'لف فوق المية مع صحابك.' },
    description: {
      en: 'An inflatable ride pulled by a boat that spins as it goes. Great for groups.',
      ar: 'لعبة نفخ بيشدها لانش وبتلف وهي ماشية. تجنن مع الشلة.',
    },
    details: { durationMinutes: 10, minAge: 10 },
    media: ['drive/rotating-ride-1.jpg'],
  },

  {
    slug: 'wawa-land',
    category: 'aqua-park',
    priceUnit: 'PER_TICKET',
    basePrice: '450.00',
    childPrice: '300.00',
    featured: true,
    ...SEASON_2027,
    name: { en: 'Wawa Land Aqua Park', ar: 'أكوا بارك واوا لاند' },
    summary: { en: 'A day of slides and pools for the whole family.', ar: 'يوم زحاليق وحمامات سباحة لكل العيلة.' },
    description: {
      en: 'Day tickets to Wawa Land: water slides, pools and kids areas. Choose adult and child tickets for your date.',
      ar: 'تذاكر يوم كامل في واوا لاند: زحاليق وحمامات سباحة وأماكن للأطفال. اختار عدد تذاكر الكبار والأطفال واليوم.',
    },
    details: { transportIncluded: false },
    media: ['drive/wawa-land-1.jpg', 'drive/wawa-land-2.jpg'],
  },
];
