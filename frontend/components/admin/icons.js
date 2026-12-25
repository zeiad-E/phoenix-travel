const PATHS = {
  overview: 'M4 11.5 12 4l8 7.5M6 10v10h12V10M10 20v-6h4v6',
  bookings: 'M6 3h12v18l-3-2-3 2-3-2-3 2ZM9 8h6M9 12h6',
  calendar: 'M4 6h16v14H4ZM4 10.5h16M8 3v4M16 3v4M8 14h2M14 14h2',
  items: 'M3 17q2.3-2 4.5 0t4.5 0 4.5 0 4.5 0M5 14l1-3h12l1 3M12 11V3l5 5h-5',
  categories: 'M4 4h7v7H4ZM13 4h7v7h-7ZM4 13h7v7H4ZM13 13h7v7h-7Z',
  hotels: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3',
  media: 'M4 5h16v14H4ZM4 16l5-5 4 4 2-2 5 5M15.5 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  reviews: 'm12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z',
  reports: 'M4 20h16M7 20v-7M12 20V6M17 20v-10',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  admins: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 3.5 6',
  more: 'M4 7h16M4 12h16M4 17h16',
  site: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  language: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.5 3.6 5.5 3.6 9S14.5 18.5 12 21c-2.5-2.5-3.6-5.5-3.6-9S9.5 5.5 12 3Z',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  plus: 'M12 5v14M5 12h14',
  back: 'M20 12H5M11 6l-6 6 6 6',
  close: 'M6 6l12 12M18 6 6 18',
  copy: 'M8 8h12v12H8ZM16 8V4H4v12h4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  edit: 'M4 20l1-4L16 5l3 3L8 19ZM14 7l3 3',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  warning: 'M12 4 2.5 20h19ZM12 10v5M12 17.5v.5',
  tick: 'm4.5 12.5 5 5L19.5 7',
  play: 'M8 5v14l11-7Z',
};

/** One stroke, one weight. `flip` turns an arrow around in Arabic. */
export const Icon = ({ name, flip, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-flip={flip || undefined}>
    <path d={PATHS[name]} />
  </svg>
);
