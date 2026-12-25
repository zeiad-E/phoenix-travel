import s from './TornEdge.module.css';

/** A ragged line, always the same one for the same seed. */
function tear(seed, base, rough) {
  let n = seed * 7919;
  const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  let y = base;
  let d = '';
  for (let x = 0; x <= 1440; x += 9 + random() * 13) {
    y = Math.min(base + 13, Math.max(base - 13, y + (random() - 0.5) * rough));
    d += `L${x.toFixed(0)} ${y.toFixed(1)}`;
  }
  return `M0 60${d}L1440 ${y.toFixed(1)}V60Z`;
}

/** The torn-paper edge of the client's printed banner. Sits on top of the section before it. */
export default function TornEdge({ seed }) {
  return (
    <svg className={s.edge} viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
      <path d={tear(seed, 20, 9)} className={s.fibre} />
      <path d={tear(seed + 1, 31, 11)} fill="currentColor" />
    </svg>
  );
}
