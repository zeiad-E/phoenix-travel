const Svg = (props) => <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...props} />;

export const WhatsAppIcon = () => (
  <Svg fill="currentColor">
    <path d="M12 2a9.9 9.9 0 0 0-8.5 15L2 22l5.2-1.4A9.9 9.9 0 1 0 12 2Zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-3-.2-.3A8 8 0 1 1 12 20Zm4.5-6c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.6 6.6 0 0 1-3.2-2.9c-.3-.4.2-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.1 5 5 0 0 0 1.1 2.7 11.5 11.5 0 0 0 4.4 3.9c1.6.7 2.3.8 3.1.6a2.6 2.6 0 0 0 1.7-1.2 2 2 0 0 0 .2-1.2c-.1-.2-.3-.2-.5-.4Z" />
  </Svg>
);

export const PhoneIcon = () => (
  <Svg fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 12l5 2v4a2 2 0 0 1-2.2 2A16 16 0 0 1 3 5.2 2 2 0 0 1 5 3Z" />
  </Svg>
);

export const PinIcon = () => (
  <Svg fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M12 21c4-4.6 7-8 7-11.5a7 7 0 0 0-14 0C5 13 8 16.4 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Svg>
);

export const StarIcon = (props) => (
  <Svg fill="currentColor" {...props}>
    <path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9Z" />
  </Svg>
);

export const MailIcon = () => (
  <Svg fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M3 5.5h18v13H3Z" />
    <path d="m3 6.5 9 7 9-7" />
  </Svg>
);

export const ClockIcon = () => (
  <Svg fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5.5l3.5 2" />
  </Svg>
);

export const ArrowIcon = () => (
  <Svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 12h15M13 6l6 6-6 6" />
  </Svg>
);

export const TickIcon = () => (
  <Svg fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="m4.5 12.5 5 5L19.5 7" />
  </Svg>
);

export const CrossIcon = () => (
  <Svg fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);

// The facts of an item: guests, beds, minutes… One stroke, one weight.
const FACTS = {
  guests: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 3.5 6',
  rooms: 'M5 21V4h11v17M3 21h18M12.5 12.5v.5M16 7h3v14',
  beds: 'M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3H10v6M6.5 12.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  baths: 'M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM6 12V6a2.5 2.5 0 0 1 5 0M7 19l-1 2M17 19l1 2',
  floor: 'M4 20h4v-4h4v-4h4V8h4V4',
  view: 'M2 9q2.5-2.5 5 0t5 0 5 0 5 0M2 14.5q2.5-2.5 5 0t5 0 5 0 5 0M2 20q2.5-2.5 5 0t5 0 5 0 5 0',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5.5l3.5 2',
  age: 'M12 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6 11l4-1h4l4 1M10 10v5l-1.5 7M14 10v5l1.5 7',
  ride: 'M3 16v-4l2.5-5.5h13L21 12v4ZM3 12h18M6 16v2.5M18 16v2.5',
  luggage: 'M6 8h12v12H6ZM9.5 8V4h5v4M10 11.5v5M14 11.5v5',
  nights: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z',
  key: 'M8 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 11h9v3.5M17.5 11v3',
};
export const FactIcon = ({ name }) => (
  <Svg fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d={FACTS[name]} />
  </Svg>
);

const SOCIAL = {
  facebook: 'M13.5 21.5v-8.2h2.8l.5-3.3h-3.3V7.9c0-1 .4-1.8 1.9-1.8h1.5V3.2c-.7-.1-1.6-.2-2.4-.2-2.7 0-4.4 1.6-4.4 4.5V10H7v3.3h3.1v8.2Z',
  instagram: 'M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3Zm4 2.8a4.2 4.2 0 1 1 0 8.4 4.2 4.2 0 0 1 0-8.4Zm0 1.9a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Zm4.5-3.3a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2Z',
  tiktok: 'M16 2.5c.3 2.3 1.7 3.8 4 4v3.2c-1.5 0-2.8-.4-4-1.2v6.4c0 4-2.7 6.6-6.2 6.6a6 6 0 0 1-6-6c0-3.7 3-6.3 6.8-6v3.4c-1.9-.3-3.4.8-3.4 2.6 0 1.5 1.1 2.6 2.6 2.6 1.7 0 2.8-1.2 2.8-3.2V2.5Z',
  youtube: 'M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9A28 28 0 0 0 2 12a28 28 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28 28 0 0 0 22 12a28 28 0 0 0-.4-4.8ZM10 15.2V8.8l5.5 3.2Z',
};
export const SocialIcon = ({ name }) => <Svg fill="currentColor" fillRule="evenodd"><path d={SOCIAL[name]} /></Svg>;
