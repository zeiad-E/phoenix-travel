import TornEdge from './TornEdge';
import s from './Sheet.module.css';

/** The paper the content of an inner page is written on. Its torn top lies over the colour before it. */
export default function Sheet({ seed = 5, tone, className = '', children, ...rest }) {
  return (
    <div className={s.sheet} data-tone={tone} {...rest}>
      <TornEdge seed={seed} />
      <div className={`wrap ${className}`}>{children}</div>
    </div>
  );
}
