import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminContext';
import { adminApi } from './api';

/**
 * Reads from the API, and again after every change made in the dashboard, so no screen shows old
 * data. The last answer stays on screen while a new one is on its way. No path, no call.
 */
export function useApi(path) {
  const [answer, setAnswer] = useState({});
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    adminApi(path, { signal: abort.signal }).then(
      (data) => setAnswer({ path, data }),
      (error) => error.name !== 'AbortError' && setAnswer((old) => ({ path, data: old.path === path ? old.data : undefined, error })),
    );
    return () => abort.abort();
  }, [path, turn]);

  const reload = useCallback(() => setTurn((n) => n + 1), []);
  useEffect(() => {
    window.addEventListener('admin:changed', reload);
    return () => window.removeEventListener('admin:changed', reload);
  }, [reload]);
  return { ...answer, loading: Boolean(path) && answer.path !== path, reload };
}

/** The filters of a list live in the address, so the back button and a refresh keep them. */
export function useFilters() {
  const router = useRouter();
  const params = useSearchParams();
  const set = (part) => {
    const next = new URLSearchParams(params);
    if (!('page' in part)) next.delete('page');
    for (const [key, value] of Object.entries(part)) value ? next.set(key, value) : next.delete(key);
    router.replace(`?${next}`, { scroll: 'page' in part });
  };
  return [Object.fromEntries(params), set];
}

/** '?status=PENDING&page=2' from the values that are set. */
export const query = (values) => {
  const text = new URLSearchParams(Object.entries(values).filter(([, value]) => value)).toString();
  return text && `?${text}`;
};

/** Does one thing at a time, says how it went, and answers whether it worked. */
export function useAction() {
  const { say, problem, w } = useAdmin();
  const [busy, setBusy] = useState(false);
  const run = async (work, done = w.common.saved) => {
    if (busy) return false;
    setBusy(true);
    try {
      await work();
      if (done) say(done);
      return true;
    } catch (error) {
      say(problem(error), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [run, busy];
}

const read = (value, path) => path.split('.').reduce((part, key) => part?.[key], value);
const write = (value, [key, ...rest], next) => ({ ...value, [key]: rest.length ? write(value?.[key], rest, next) : next });

/**
 * The values of a form and what the API found wrong with them. Names are the API's own paths, such
 * as 'name.ar', so a problem always lands on its field.
 */
export function useForm(start) {
  const { say, problem, w, lang, dirtyRef } = useAdmin();
  const [value, setValue] = useState(start);
  const [saved, setSaved] = useState(start);
  const [wrong, setWrong] = useState({});
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const stay = (e) => e.preventDefault();
    dirtyRef.current += 1;
    window.addEventListener('beforeunload', stay);
    return () => {
      dirtyRef.current -= 1;
      window.removeEventListener('beforeunload', stay);
    };
  }, [dirty, dirtyRef]);

  const get = (name) => read(value, name);
  const put = (name, next) => setValue((old) => write(old, name.split('.'), next));
  /** What is wrong with a field. The API explains it in English only. */
  const error = (name) => wrong[name] && (lang === 'en' ? wrong[name] : w.common.wrongValue);
  const field = (name) => ({ value: get(name) ?? '', onChange: (e) => put(name, e.target.value), error: error(name) });

  /** onSubmit={form.submit(send)}. `send` returns the values as they were saved, if they are not the same. */
  const submit = (send, done = w.common.saved) => async (e) => {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    setBusy(true);
    setWrong({});
    try {
      const next = (await send(value)) ?? value;
      setValue(next);
      setSaved(next);
      if (done) say(done);
    } catch (problemFound) {
      if (Array.isArray(problemFound.details)) setWrong(Object.fromEntries(problemFound.details.map(({ path, message }) => [path.replace('body.', ''), message])));
      say(problem(problemFound), 'error');
      requestAnimationFrame(() => {
        const first = form.querySelector('[aria-invalid="true"]');
        first?.focus({ preventScroll: true });
        first?.scrollIntoView({ block: 'center' });
      });
    } finally {
      setBusy(false);
    }
  };
  return { value, get, put, field, error, submit, busy, dirty };
}

/** What people type → what the API takes. An empty field is null. */
export const toNumber = (text) => (String(text ?? '').trim() === '' ? null : Number(text));
export const toText = (text) => String(text ?? '').trim() || null;
