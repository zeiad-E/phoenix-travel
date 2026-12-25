'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api/client';
import Field, { Check } from '@/components/ui/Field';
import { otherLocale } from '@/i18n/config';
import kit from './kit.module.css';
import s from './Shell.module.css';

const Frame = ({ children }) => (
  <main id="main" className={`${kit.admin} ${s.login}`}>
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made file */}
      <img src="/brand/phoenix-180.png" alt="Phoenix Travel" width="180" height="180" />
      {children}
    </div>
  </main>
);

/** Signing in, then on to the screen that was asked for. */
export default function Login({ words: w, base, next }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    const { username, password } = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError(null);
    try {
      await api('/admin/auth/login', { body: { username, password } });
      window.location.replace(base + next);
    } catch (problem) {
      setError(w.errors[problem.status === 0 ? 0 : problem.code] ?? w.errors.OTHER);
      setBusy(false);
    }
  };

  return (
    <Frame>
      <h1>{w.login.title}</h1>
      <p>{w.login.text}</p>
      <form onSubmit={send}>
        <Field label={w.login.username} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr" required maxLength={64} />
        <Field label={w.login.password} name="password" type={shown ? 'text' : 'password'} autoComplete="current-password" dir="ltr" required maxLength={200} />
        <Check label={w.login.show} checked={shown} onChange={(e) => setShown(e.target.checked)} />
        {error && <p className={s.wrong} role="alert">{error}</p>}
        <button className="button" disabled={busy}>{busy ? w.login.busy : w.login.submit}</button>
      </form>
      <a href={`${base.replace(`/${w.lang}/`, `/${otherLocale(w.lang)}/`)}/login`} lang={otherLocale(w.lang)} title={w.nav.languageHint}>{w.nav.language}</a>
    </Frame>
  );
}

/** The sign-in of 15 minutes is over, the longer one may not be: renew it, or go and sign in. */
export function Renew({ words: w, base }) {
  useEffect(() => {
    const here = window.location.pathname.slice(base.length) + window.location.search;
    api('/admin/auth/refresh', { method: 'POST' })
      .catch(() => {})
      .then(() => api('/admin/auth/me'))
      .then(
        () => window.location.reload(),
        () => window.location.replace(`${base}/login?next=${encodeURIComponent(here)}`),
      );
  }, [base]);
  return <Frame><p role="status">{w.login.checking}</p></Frame>;
}
