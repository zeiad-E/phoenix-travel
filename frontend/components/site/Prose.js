import { fill } from '@/lib/format';
import s from './Prose.module.css';

/** Short sections of plain text: about, terms, privacy. */
export default function Prose({ sections, values = {}, children }) {
  return (
    <div className={s.prose}>
      {sections.map(({ title, text }) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{fill(text, values)}</p>
        </section>
      ))}
      {children}
    </div>
  );
}
