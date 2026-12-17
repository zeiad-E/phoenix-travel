// The 7 launch categories (SVC-02). `cover` names a file in ../assets.
const defaultPolicy = {
  en: 'Free cancellation up to 48 hours before the start date. Later cancellations or no-shows forfeit the deposit.',
  ar: 'الإلغاء مجاني حتى 48 ساعة قبل تاريخ البدء. في حالة الإلغاء بعد ذلك أو عدم الحضور لا يُسترد العربون.',
};

export const categories = [
  {
    slug: 'apartments',
    bookingMode: 'UNIT',
    icon: 'apartment',
    sortOrder: 1,
    cover: 'drive/lido-class-1.jpg',
    name: { en: 'Summer Apartments', ar: 'شقق مصيفية' },
    summary: {
      en: 'Furnished apartments close to the beach, rented by the night.',
      ar: 'شقق مفروشة قريبة من البحر، بالإيجار بالليلة.',
    },
    description: {
      en: 'Holiday apartments in Marsa Matrouh for families and groups of friends. Pick your dates, see the price for every night, and book in a few minutes.',
      ar: 'شقق مصيفية في مرسى مطروح للعائلات والأصحاب. اختار المواعيد اللي تناسبك، شوف سعر كل ليلة، واحجز في دقايق.',
    },
    depositType: 'FIXED',
    depositValue: '500.00',
  },
  {
    slug: 'safari',
    bookingMode: 'ACTIVITY',
    icon: 'safari',
    sortOrder: 2,
    cover: 'drive/safari-1.jpg',
    name: { en: 'Desert Safari', ar: 'رحلات السفاري' },
    summary: {
      en: 'Beach buggies, a Bedouin camp, dinner under the stars and evening shows.',
      ar: 'بيتش باجي ومخيم بدوي وعشا تحت النجوم وسهرة عروض.',
    },
    description: {
      en: 'An evening in the desert outside Marsa Matrouh: ride a beach buggy, relax in a Bedouin camp, share a traditional dinner and enjoy the shows.',
      ar: 'سهرة في صحرا مطروح: بيتش باجي، قعدة بدوي، عشا أبو مردم وعروض لحد آخر الليل.',
    },
  },
  {
    slug: 'water-games',
    bookingMode: 'ACTIVITY',
    icon: 'water',
    sortOrder: 3,
    cover: 'drive/water-car-2.jpg',
    name: { en: 'Water Sports', ar: 'الألعاب المائية' },
    summary: {
      en: "Parasailing, water car and fun rides on Matrouh's turquoise sea.",
      ar: 'باراشوت وسيارة مائية والدوّارة على مية مطروح الفيروزي.',
    },
    description: {
      en: 'Add some adrenaline to your beach day. Book a ride online and pay on the day.',
      ar: 'زوّد يوم البحر شوية حماس. احجز لعبتك أونلاين وادفع يومها.',
    },
  },
  {
    slug: 'aqua-park',
    bookingMode: 'ACTIVITY',
    icon: 'aqua',
    sortOrder: 4,
    cover: 'drive/wawa-land-1.jpg',
    name: { en: 'Aqua Park', ar: 'أكوا بارك' },
    summary: {
      en: 'Slides, pools and a full day of fun for the whole family.',
      ar: 'زحاليق وحمامات سباحة ويوم كامل من المتعة لكل العيلة.',
    },
    description: {
      en: 'Tickets for the aqua parks around Marsa Matrouh, for adults and children.',
      ar: 'تذاكر أكوا بارك في مطروح للكبار والأطفال.',
    },
  },
  {
    slug: 'yacht-trips',
    bookingMode: 'INQUIRY',
    icon: 'yacht',
    sortOrder: 5,
    cover: 'drive/yacht-1.jpg',
    whatsappOnly: true,
    name: { en: 'Yacht Trips', ar: 'رحلات اليخت' },
    summary: {
      en: 'A day at sea: swimming stops, music, food and the best beaches seen from the water.',
      ar: 'يوم في البحر: سباحة ومزيكا وأكل وأحلى شواطئ مطروح من قلب البحر.',
    },
    description: {
      en: 'Yacht prices change with the day and the season, so we confirm every trip with you directly. Message us on WhatsApp and we will reply with times and prices.',
      ar: 'أسعار اليخت بتتغير حسب اليوم والموسم، علشان كده بنأكد كل رحلة معاك مباشرة. ابعتلنا على واتساب ونرد عليك بالمواعيد والأسعار.',
    },
  },
  {
    slug: 'transportation',
    bookingMode: 'ROUTE',
    icon: 'car',
    sortOrder: 6,
    name: { en: 'Transfers & Transport', ar: 'الانتقالات والمواصلات' },
    summary: {
      en: 'Airport pickups, city rides and trips to the beaches, by taxi, car, microbus or bus.',
      ar: 'توصيل من وإلى المطار ومشاوير داخل المدينة ورحلات للشواطئ: تاكسي أو ملاكي أو تونية أو ميكروباص أو أتوبيس.',
    },
    description: {
      en: 'Choose a vehicle and a route to see the fixed price. Need a route that is not listed? Message us and we will send you a quote.',
      ar: 'اختار العربية والمشوار وهتعرف السعر على طول. مشوارك مش موجود؟ ابعتلنا وهنبعتلك السعر.',
    },
  },
  {
    // Hidden until the first partner hotel is added (HTL-0A).
    slug: 'hotels',
    bookingMode: 'STOCK',
    icon: 'hotel',
    sortOrder: 7,
    active: false,
    name: { en: 'Hotels', ar: 'الفنادق' },
    summary: {
      en: 'Rooms in partner hotels across Marsa Matrouh, booked by the night.',
      ar: 'غرف في فنادق شريكة في مرسى مطروح، بالحجز بالليلة.',
    },
    description: {
      en: 'Compare room types in our partner hotels, check live availability and book.',
      ar: 'قارن بين أنواع الغرف في الفنادق الشريكة، شوف المتاح واحجز على طول.',
    },
  },
].map((category) => ({ active: true, whatsappOnly: false, depositType: 'NONE', policy: defaultPolicy, ...category }));
