// Starting copy for the static pages (HOME-02, HOME-07, ABT-01, CNT-01, decision D3).
// The frontend (P8) moves it into its ar.json / en.json content. Each content key is one
// section in both languages. Terms and privacy are starting drafts for the client to review.

export const pages = [
  {
    slug: 'home',
    seo: {
      title: { en: 'Phoenix Travel | Holidays in Marsa Matrouh', ar: 'فونكس ترافل | مصيفك في مرسى مطروح' },
      description: {
        en: 'Summer apartments, yacht trips, desert safari, water sports, aqua park tickets and transfers in Marsa Matrouh, Egypt.',
        ar: 'شقق مصيفية ورحلات يخت وسفاري وألعاب مائية وتذاكر أكوا بارك وانتقالات في مرسى مطروح.',
      },
    },
    content: {
      overviewTitle: { en: 'Your holiday in Marsa Matrouh, sorted', ar: 'الدلع له ناسه… واحنا أهل الدلع' },
      overviewBody: {
        en: 'Phoenix Travel is a local tourism company in Marsa Matrouh. We arrange everything for your stay on the Mediterranean coast: apartments by the sea, yacht trips, desert safari nights, water sports, aqua park tickets and transfers. Tell us what you want and we take care of the rest.',
        ar: 'فونكس ترافل شركة سياحة من قلب مرسى مطروح. بنجهزلك كل حاجة في مصيفك: شقق قريبة من البحر، رحلات يخت، سهرات سفاري، ألعاب مائية، تذاكر أكوا بارك ومواصلات. عليك تختار وعلينا الانبساط.',
      },
      whyTitle: { en: 'Why Marsa Matrouh?', ar: 'ليه مرسى مطروح؟' },
      whyBody: {
        en: "Marsa Matrouh is one of Egypt's most beautiful summer destinations, known for its turquoise water and white sandy beaches such as Agiba, Cleopatra and Rommel. It is calm, sunny and full of local character, and we know every corner of it.",
        ar: 'مرسى مطروح من أجمل مصايف مصر، بميتها الفيروزي ورملها الأبيض وشواطئها زي عجيبة وكليوباترا وروميل. هادية ومشمسة وليها طعم خاص، واحنا عارفين كل ركن فيها.',
      },
    },
  },
  {
    slug: 'about',
    seo: {
      title: { en: 'About Phoenix Travel', ar: 'عن فونكس ترافل' },
      description: {
        en: 'A local tourism company in Marsa Matrouh, run by Moamen Fouda.',
        ar: 'شركة سياحة من مرسى مطروح بإدارة أ/ مؤمن فوده.',
      },
    },
    content: {
      storyTitle: { en: 'Who we are', ar: 'احنا مين' },
      story: {
        en: 'Phoenix Travel is a tourism services company based in Marsa Matrouh and managed by Moamen Fouda. We started by helping families find the right summer apartment, and grew into a one-stop shop for everything a visitor needs on the coast.',
        ar: 'فونكس ترافل شركة خدمات سياحية في مرسى مطروح بإدارة أ/ مؤمن فوده. بدأنا بإننا نساعد العائلات تلاقي الشقة المناسبة للمصيف، وكبرنا لحد ما بقينا بنقدم كل اللي الزائر محتاجه على الساحل.',
      },
      offerTitle: { en: 'What we offer', ar: 'بنقدم إيه' },
      offer: {
        en: 'Summer apartments, yacht trips, desert safari, water sports, aqua park tickets, beach bookings and transfers, all from one team you can reach on WhatsApp.',
        ar: 'شقق مصيفية، رحلات يخت، سفاري، ألعاب مائية، تذاكر أكوا بارك، حجز شواطئ ومواصلات، وكله مع فريق واحد تقدر تكلمه على واتساب.',
      },
      whyTitle: { en: 'Why travel with us', ar: 'ليه تختارنا' },
      why: {
        en: 'We live here. We know the beaches, the best times to go and the people who run each trip. We answer quickly, keep prices clear, and confirm every booking with you personally.',
        ar: 'احنا من هنا. عارفين الشواطئ وأحسن المواعيد والناس اللي بتنظم كل رحلة. بنرد بسرعة، وأسعارنا واضحة، وبنأكد كل حجز معاك بنفسنا.',
      },
    },
  },
  {
    slug: 'contact',
    seo: {
      title: { en: 'Contact Phoenix Travel', ar: 'تواصل مع فونكس ترافل' },
      description: { en: 'Call or WhatsApp us to plan your trip to Marsa Matrouh.', ar: 'كلمنا أو ابعتلنا واتساب ونخططلك مصيفك في مطروح.' },
    },
    content: {
      title: { en: 'Get in touch', ar: 'كلمنا' },
      intro: {
        en: 'Questions about a trip, an apartment or a booking? Call us, send a WhatsApp message or use the form, and we will get back to you quickly.',
        ar: 'عندك سؤال عن رحلة أو شقة أو حجز؟ كلمنا أو ابعتلنا واتساب أو املا الفورم، وهنرد عليك بسرعة.',
      },
    },
  },
  {
    slug: 'terms',
    seo: {
      title: { en: 'Booking Terms', ar: 'شروط الحجز' },
      description: { en: 'Terms for bookings made with Phoenix Travel.', ar: 'شروط الحجز مع فونكس ترافل.' },
    },
    content: {
      title: { en: 'Booking terms', ar: 'شروط الحجز' },
      body: {
        en: 'Every booking made on this website is a request until Phoenix Travel confirms it with you by phone or WhatsApp. A pending booking holds your dates for 24 hours. Prices are in Egyptian pounds and are fixed when you book. Payment is in cash unless another method is offered. Cancellation and deposit rules are shown on each service before you book.',
        ar: 'أي حجز على الموقع بيكون طلب لحد ما فونكس ترافل تأكده معاك بالتليفون أو واتساب. الحجز المعلّق بيحجزلك المواعيد 24 ساعة. الأسعار بالجنيه المصري وبتتثبت وقت الحجز. الدفع كاش إلا لو فيه طريقة دفع تانية متاحة. شروط الإلغاء والعربون مكتوبة على كل خدمة قبل الحجز.',
      },
    },
  },
  {
    slug: 'privacy',
    seo: {
      title: { en: 'Privacy Policy', ar: 'سياسة الخصوصية' },
      description: { en: 'How Phoenix Travel uses your information.', ar: 'إزاي فونكس ترافل بتستخدم بياناتك.' },
    },
    content: {
      title: { en: 'Privacy policy', ar: 'سياسة الخصوصية' },
      body: {
        en: 'We collect only what we need to handle your booking or message: your name, phone number and, if you give them, your email, nationality and notes. We use them to contact you about your booking. We do not sell or share them with anyone except the provider of the service you booked. Review emails are never shown publicly. To ask us to delete your data, contact us by phone or WhatsApp.',
        ar: 'بناخد بس البيانات اللي محتاجينها علشان حجزك أو رسالتك: اسمك ورقم تليفونك، ولو حبيت إيميلك وجنسيتك وملاحظاتك. بنستخدمها علشان نتواصل معاك بخصوص الحجز. مش بنبيعها ولا بنديها لحد غير مقدم الخدمة اللي حجزتها. الإيميل في التقييمات عمره ما بيظهر للناس. لو عايز نمسح بياناتك كلمنا بالتليفون أو واتساب.',
      },
    },
  },
];
