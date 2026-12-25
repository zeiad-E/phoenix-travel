'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fill } from '@/lib/format';
import { Dialog } from './kit';
import s from './kit.module.css';

const Context = createContext(null);
export const useAdmin = () => useContext(Context);

/**
 * What every dashboard screen needs: the words, links under the secret address, a short message at
 * the bottom (say), and a question before something that cannot be undone (ask).
 */
export default function AdminProvider({ words: w, base, admin, children }) {
  const { lang } = w;
  const [note, setNote] = useState(null);
  const [question, setQuestion] = useState(null);
  const toast = useRef(null);
  const dirtyRef = useRef(0); // how many forms have changes that are not saved

  const say = useCallback((text, kind) => setNote({ text, kind }), []);

  useEffect(() => {
    if (!note) return;
    const box = toast.current;
    box.showPopover(); // the top layer, so an open dialog does not cover it
    const timer = setTimeout(() => setNote(null), note.kind === 'error' ? 9000 : 4500);
    return () => {
      clearTimeout(timer);
      box.hidePopover();
    };
  }, [note]);

  useEffect(() => {
    const leave = () => {
      const here = window.location.pathname.slice(base.length) + window.location.search;
      window.location.replace(`${base}/login?next=${encodeURIComponent(here)}`);
    };
    window.addEventListener('admin:signed-out', leave);
    return () => window.removeEventListener('admin:signed-out', leave);
  }, [base]);

  const value = useMemo(
    () => ({
      w,
      lang,
      base,
      admin,
      say,
      dirtyRef,
      to: (path) => `${base}${path}`,
      /** The text of { en, ar } in the language of the dashboard, else in the other one. */
      t: (text) => text?.[lang] || text?.en || text?.ar || '',
      /** What went wrong, in the admin's words. */
      problem: (error) => {
        const code = error.status === 0 ? 0 : error.code?.endsWith('_NOT_FOUND') ? 'NOT_FOUND' : error.code;
        return fill(w.errors[code] ?? w.errors.OTHER, Array.isArray(error.details) ? {} : (error.details ?? {}));
      },
      /** await ask({ title, text, action }) → true when they agree. */
      ask: (what) => new Promise((resolve) => setQuestion({ ...what, resolve })),
    }),
    [w, lang, base, admin, say],
  );

  const answer = (yes) => {
    question.resolve(yes);
    setQuestion(null);
  };

  return (
    <Context value={value}>
      {children}
      {question && (
        <Dialog title={question.title} onClose={() => answer(false)} small>
          <p>{question.text}</p>
          <div className={s.actions}>
            <button type="button" className="button" onClick={() => answer(true)}>{question.action}</button>
            <button type="button" className="button" data-kind="quiet" onClick={() => answer(false)}>{question.keep ?? w.common.cancel}</button>
          </div>
        </Dialog>
      )}
      <div ref={toast} popover="manual" className={s.toast} data-kind={note?.kind} role={note?.kind === 'error' ? 'alert' : 'status'}>{note?.text}</div>
    </Context>
  );
}
