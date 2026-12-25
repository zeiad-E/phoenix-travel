import { useId } from 'react';
import s from './Field.module.css';

/** A label, its input and what is wrong with it. `as` can be 'input', 'select' or 'textarea'. */
export default function Field({ as: Tag = 'input', label, hint, error, className = '', ...rest }) {
  const id = useId();
  const notes = [hint && `${id}h`, error && `${id}e`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`${s.field} ${className}`}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-describedby={notes} aria-invalid={error ? true : undefined} {...rest} />
      {hint && <p id={`${id}h`} className={s.hint}>{hint}</p>}
      {error && <p id={`${id}e`} className={s.error}>{error}</p>}
    </div>
  );
}

/** A tick with its sentence. */
export function Check({ label, error, ...rest }) {
  const id = useId();
  return (
    <div className={s.check}>
      <input type="checkbox" id={id} aria-describedby={error ? `${id}e` : undefined} aria-invalid={error ? true : undefined} {...rest} />
      <label htmlFor={id}>{label}</label>
      {error && <p id={`${id}e`} className={s.error}>{error}</p>}
    </div>
  );
}

/** People never see this one. Programs that fill in every field do, and the API ignores what they send. */
export const Trap = () => (
  <div className={s.trap} aria-hidden="true">
    <label>
      Website
      <input name="website" tabIndex={-1} autoComplete="off" />
    </label>
  </div>
);

/** One of a few answers, as a row of buttons. */
export function Choice({ legend, name, options, value, onChange }) {
  return (
    <fieldset className={s.choice}>
      <legend>{legend}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} disabled={option.disabled} onChange={() => onChange(option.value)} />
            <span>
              {option.label}
              {option.note && <small>{option.note}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A number with a minus and a plus. */
export function Stepper({ label, hint, value, min = 1, max = 500, onChange, words }) {
  const id = useId();
  return (
    <div className={s.stepper} role="group" aria-labelledby={id}>
      <span id={id}>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <button type="button" aria-label={words.less} disabled={value <= min} onClick={() => onChange(value - 1)}><Sign /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={words.more} disabled={value >= max} onClick={() => onChange(value + 1)}><Sign plus /></button>
    </div>
  );
}

const Sign = ({ plus }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d={plus ? 'M3 9h12M9 3v12' : 'M3 9h12'} />
  </svg>
);
