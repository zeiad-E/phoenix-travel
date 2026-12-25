'use client';

import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import s from './error.module.css';

// An error page cannot read the dictionaries (they stay on the server), so its few words live here.
const WORDS = {
  en: { title: 'Something went wrong', text: 'The page could not load. Please try again in a moment.', again: 'Try again' },
  ar: { title: 'حصلت مشكلة', text: 'الصفحة محمّلتش. جرّب تاني بعد شوية.', again: 'جرّب تاني' },
};

export default function ErrorPage({ error, retry }) {
  const words = WORDS[useParams().lang] ?? WORDS.en;
  useEffect(() => console.error(error), [error]);
  return (
    <div className={s.error}>
      <div className="wrap">
        <h1>{words.title}</h1>
        <p>{words.text}</p>
        <button type="button" className="button" onClick={() => retry()}>{words.again}</button>
      </div>
    </div>
  );
}
