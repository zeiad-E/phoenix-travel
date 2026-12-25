'use client';

import Link from 'next/link';
import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import Field, { Check } from '@/components/ui/Field';
import { fill, plural } from '@/lib/format';
import { useAdmin } from './AdminContext';
import { Icon } from './icons';
import s from './kit.module.css';

/** The top of a screen: where to go back to, its name, and what can be done on it. */
export function PageHead({ title, text, back, children }) {
  const { w, to } = useAdmin();
  return (
    <header className={s.head}>
      <title>{`${title} | ${w.title}`}</title>
      {back !== undefined && (
        <Link className={s.back} href={to(back.href)}><Icon name="back" flip size={18} />{back.name}</Link>
      )}
      <div>
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {children && <div className={s.tools}>{children}</div>}
    </header>
  );
}

/** A window over the page. `side` opens it along the edge, for reading details next to a list. */
export function Dialog({ title, onClose, side, small, children }) {
  const { w } = useAdmin() ?? {};
  const ref = useRef(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close(); // gives the focus back to what opened it
  }, []);
  const own = (work) => (e) => {
    if (e.target !== e.currentTarget) return; // choosing a file fires "cancel" too
    e.preventDefault();
    work();
  };
  return (
    <dialog ref={ref} className={s.dialog} data-side={side || undefined} data-small={small || undefined} aria-labelledby={id} onCancel={own(onClose)} onMouseDown={own(onClose)}>
      <div className={s.window}>
        <div className={s.dialogHead}>
          <h2 id={id}>{title}</h2>
          <button type="button" className={s.icon} aria-label={w?.common.close} onClick={onClose}><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** What an API answer looks like before it is there, and when it did not come. Else the children. */
export function Loaded({ from, rows = 6, children }) {
  const { w, problem } = useAdmin();
  if (from.data) return <div className={s.loaded} aria-busy={from.loading || undefined}>{children(from.data)}</div>;
  if (from.error) {
    return (
      <div className={s.empty} role="alert">
        <p><b>{w.common.failed}</b> {problem(from.error)}</p>
        <button type="button" className="button" data-kind="quiet" onClick={from.reload}>{w.common.retry}</button>
      </div>
    );
  }
  return (
    <div className={s.skeleton} role="status" aria-label={w.common.loading}>
      {Array.from({ length: rows }, (_, i) => <span key={i} />)}
    </div>
  );
}

export const Empty = ({ children }) => <div className={s.empty}>{children}</div>;

const TONES = { PENDING: 'wait', CONFIRMED: 'good', COMPLETED: 'done', CANCELLED: 'bad', NO_SHOW: 'bad', EXPIRED: 'off', APPROVED: 'good', REJECTED: 'bad' };
export const Chip = ({ tone, status, children }) => <span className={s.chip} data-tone={tone ?? TONES[status]}>{children}</span>;

/** rows: [{ key, href | onOpen, cells: [first, …] }]. The whole row opens; on a phone each row is a small block. */
export function Table({ label, head, rows, named }) {
  return (
    <table className={s.table} data-named={named || undefined}>
      <caption>{label}</caption>
      <thead>
        <tr>{head.map((name, i) => <th key={i} scope="col">{name}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map(({ key, href, onOpen, cells: [first, ...rest] }) => (
          <tr key={key} data-opens={href || onOpen ? true : undefined}>
            <th scope="row">
              {href ? <Link href={href}>{first}</Link> : onOpen ? <button type="button" onClick={onOpen}>{first}</button> : first}
            </th>
            {rest.map((cell, i) => <td key={i} data-label={head[i + 1]}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Pager({ meta, onPage }) {
  const { w, lang } = useAdmin();
  const pages = Math.ceil(meta.total / meta.pageSize);
  return (
    <div className={s.pager}>
      <p>{plural(w.common.total, meta.total, lang)}</p>
      {pages > 1 && (
        <>
          <button type="button" className="button" data-kind="quiet" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>{w.common.prev}</button>
          <span>{fill(w.common.page, { page: meta.page, pages })}</span>
          <button type="button" className="button" data-kind="quiet" disabled={meta.page >= pages} onClick={() => onPage(meta.page + 1)}>{w.common.next}</button>
        </>
      )}
    </div>
  );
}

/** One of a few views of a list: [[value, name, count?], …]. */
export function Tabs({ label, value, options, onChange }) {
  const row = useRef(null);
  // on a phone the row is wider than the screen: the chosen one is always in sight
  useEffect(() => {
    row.current.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [value]);
  return (
    <div ref={row} className={s.tabs} role="group" aria-label={label}>
      {options.map(([key, name, count]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>
          {name}
          {count > 0 && <b>{count}</b>}
        </button>
      ))}
    </div>
  );
}

// ── Forms ───────────────────────────────────────────────────────────────────────────────

/** A part of a long form or page: its name on one side, the rest next to it. */
export const Section = ({ title, text, id, children }) => (
  <section className={s.section} id={id}>
    <div>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
    <div className={s.fields}>{children}</div>
  </section>
);

export const Row = ({ children }) => <div className={s.row}>{children}</div>;

/** Text in both languages, next to each other, so a missing one is seen at once. */
export function TwoLang({ form, name, label, hint, as, required, ...rest }) {
  const { w } = useAdmin();
  const text = form.get(name) ?? {};
  return (
    <fieldset className={s.twoLang}>
      <legend>{label}</legend>
      <div>
        {['ar', 'en'].map((lang) => {
          const other = text[lang === 'ar' ? 'en' : 'ar'];
          const language = lang === 'ar' ? w.common.arabic : w.common.english;
          return (
            <Field
              key={lang}
              as={as}
              lang={lang}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              label={<>{language}{other?.trim() && !text[lang]?.trim() && <Chip tone="wait">{fill(w.common.missing, { language })}</Chip>}</>}
              required={required}
              {...form.field(`${name}.${lang}`)}
              {...rest}
            />
          );
        })}
      </div>
      {hint && <p className={s.hint}>{hint}</p>}
    </fieldset>
  );
}

/** Which texts of the form are written in one language only: fields is [[name, label], …]. */
export function MissingText({ form, fields }) {
  const { w, lang } = useAdmin();
  const has = (text) => (Array.isArray(text) ? text.length > 0 : Boolean(text?.trim()));
  const missing = fields.filter(([name]) => {
    const text = form.get(name);
    return has(text?.ar) !== has(text?.en);
  });
  if (missing.length === 0) return null;
  return (
    <div className={s.notice}>
      <Icon name="warning" />
      <p><b>{w.common.missingTitle}.</b> {fill(w.common.missingText, { fields: missing.map(([, label]) => label).join(lang === 'ar' ? '، ' : ', ') })}</p>
    </div>
  );
}

export const FormCheck = ({ form, name, label }) => <Check label={label} checked={Boolean(form.get(name))} onChange={(e) => form.put(name, e.target.checked)} />;

/** Stays in sight at the bottom of a long form. */
export function SaveBar({ form, children }) {
  const { w } = useAdmin();
  return (
    <div className={s.saveBar}>
      <button className="button" disabled={form.busy}>{form.busy ? w.common.saving : w.common.save}</button>
      {children}
      {form.dirty && <p role="status">{w.common.unsaved}</p>}
    </div>
  );
}

const MODES = ['NONE', 'FIXED', 'PERCENT'];

/** How much to pay before arriving. A service may leave it to its category. */
export function Deposit({ form, inherit }) {
  const { w } = useAdmin();
  const type = form.get('depositType') ?? '';
  return (
    <Row>
      <Field as="select" label={w.deposit.type} {...form.field('depositType')}>
        {inherit && <option value="">{w.deposit.INHERIT}</option>}
        {MODES.map((mode) => <option key={mode} value={mode}>{w.deposit[mode]}</option>)}
      </Field>
      {['FIXED', 'PERCENT'].includes(type) && (
        <Field label={type === 'FIXED' ? w.deposit.amount : w.deposit.percent} inputMode="decimal" dir="ltr" required {...form.field('depositValue')} />
      )}
    </Row>
  );
}

/** "31.35, 27.23", or a whole Google Maps link → { lat, lng }; null when there is no place in it. */
export function readPin(text) {
  const found = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ?? text.match(/(-?\d{1,2}(?:\.\d+)?)\s*(?:,|%2C)\s*\+?(-?\d{1,3}(?:\.\d+)?)/);
  if (!found) return null;
  const [lat, lng] = [Number(found[1]), Number(found[2])];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
export const writePin = (place) => (place?.lat != null && place?.lng != null ? `${place.lat}, ${place.lng}` : '');

export function MapPin({ form, name = 'pin' }) {
  const { w } = useAdmin();
  const text = form.get(name);
  const place = readPin(text);
  return (
    <div>
      <Field label={w.pin.label} dir="ltr" hint={w.pin.hint} {...form.field(name)} error={text.trim() && !place ? w.pin.wrong : form.error('lat') ?? form.error('lng')} />
      {place && <a className={s.link} href={`https://www.google.com/maps?q=${place.lat},${place.lng}`} target="_blank" rel="noreferrer">{w.pin.open}</a>}
    </div>
  );
}

/** A small photo of a service, or an empty place for one. */
export const Thumb = ({ media, wide }) => (
  <span className={s.thumb} data-wide={wide || undefined}>
    {/* eslint-disable-next-line @next/next/no-img-element -- the small size is ready */}
    {media?.kind === 'IMAGE' ? <img src={Object.values(media.variants)[0] ?? media.src} alt="" loading="lazy" /> : <Icon name={media ? 'play' : 'media'} />}
  </span>
);
