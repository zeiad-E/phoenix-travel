'use client';

import { useRef, useState } from 'react';
import { StarIcon } from '@/components/site/icons';
import Field, { Trap } from '@/components/ui/Field';
import { api } from '@/lib/api/client';
import { plural } from '@/lib/format';
import s from './ReviewForm.module.css';

const EMAIL = /^\S+@\S+\.\S{2,}$/;

/** Anyone can write one. It appears after someone at the office has read it. */
export default function ReviewForm({ words, items, countries, lang }) {
  const form = useRef(null);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle'); // idle | sending | sent | failed | tooMany

  async function submit(e) {
    e.preventDefault();
    const { rating, name, country, email, itemId, comment, website } = Object.fromEntries(new FormData(e.currentTarget));
    const found = {
      ...(!rating && { rating: words.needRating }),
      ...(!name.trim() && { name: words.needName }),
      ...(!country && { country: words.needCountry }),
      ...(email.trim() && !EMAIL.test(email.trim()) && { email: words.badEmail }),
      ...(comment.trim().length < 10 && { comment: words.needComment }),
    };
    setErrors(found);
    const first = [...form.current.elements].find((el) => found[el.name]);
    if (first) return first.focus();

    setState('sending');
    try {
      await api('/reviews', {
        body: { rating: Number(rating), name: name.trim(), country, comment: comment.trim(), website, ...(email.trim() && { email: email.trim() }), ...(itemId && { itemId }) },
      });
      setState('sent');
    } catch (error) {
      setState(error.status === 429 ? 'tooMany' : 'failed');
    }
  }

  if (state === 'sent') return <p className={s.thanks} role="status">{words.thanks}</p>;

  return (
    <form ref={form} className={s.form} onSubmit={submit} noValidate>
      <fieldset className={s.rating} aria-describedby={errors.rating && 'rating-error'}>
        <legend>{words.rating}</legend>
        <div>
          {/* from five to one, so the stars before the chosen one can light up with CSS */}
          {[5, 4, 3, 2, 1].map((n) => (
            <label key={n}>
              <input type="radio" name="rating" value={n} aria-label={plural(words.stars, n, lang)} />
              <StarIcon width="36" height="36" />
            </label>
          ))}
        </div>
        {errors.rating && <p id="rating-error">{errors.rating}</p>}
      </fieldset>
      <div className={s.pair}>
        <Field label={words.name} name="name" autoComplete="name" maxLength={100} required error={errors.name} />
        <Field as="select" label={words.country} name="country" defaultValue="" autoComplete="country" required error={errors.country}>
          <option value="" disabled>{words.choose}</option>
          {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </Field>
      </div>
      <Field as="select" label={words.about} name="itemId" defaultValue="">
        <option value="">{words.general}</option>
        {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </Field>
      <Field as="textarea" label={words.comment} hint={words.commentHint} name="comment" rows={5} maxLength={2000} required dir="auto" error={errors.comment} />
      <Field label={words.email} name="email" type="email" dir="ltr" autoComplete="email" maxLength={200} error={errors.email} />
      <Trap />
      <p role="alert" className={s.trouble}>{(state === 'failed' || state === 'tooMany') && words[state]}</p>
      <button className="button" disabled={state === 'sending'}>{state === 'sending' ? words.sending : words.submit}</button>
    </form>
  );
}
