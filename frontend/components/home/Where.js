import Reveal from '@/components/site/Reveal';
import TornEdge from '@/components/site/TornEdge';
import s from './Where.module.css';

// Longitude and latitude → the map's own units. North is up in both languages.
const at = ([lon, lat]) => [(lon - 24.9) * 125, (32.35 - lat) * 154];
const line = (points) => {
  const p = points.map(at);
  // a smooth curve through the points
  return p.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const [a, b, c, e] = [p[i - 2] ?? p[i - 1], p[i - 1], p[i], p[i + 1] ?? p[i]];
    const one = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const two = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    return `${d}C${[...one, ...two, x, y].map((v) => v.toFixed(1)).join(' ')}`;
  }, '');
};

const COAST = line([
  [24.4, 31.7], [25.16, 31.6], [25.5, 31.55], [25.9, 31.62], [26.3, 31.52], [26.75, 31.46], [27.05, 31.4], [27.24, 31.36], [27.4, 31.22], [27.7, 31.19], [27.87, 31.25], [28.0, 31.08],
  [28.45, 31.07], [28.95, 30.85], [29.4, 30.96], [29.85, 31.16], [30.07, 31.33], [30.35, 31.47], [30.6, 31.42], [31.05, 31.6], [31.5, 31.46], [31.85, 31.53], [32.3, 31.27], [32.9, 31.1],
]);
const NILE = line([[31.23, 29.4], [31.22, 30.04], [31.12, 30.2], [30.82, 30.6], [30.72, 31.0], [30.42, 31.4]]);
const NILE_EAST = line([[31.12, 30.2], [31.25, 30.6], [31.4, 31.05], [31.8, 31.5]]);
const ROAD = line([[31.2, 30.05], [30.6, 30.45], [29.95, 31.08], [29.4, 30.88], [28.95, 30.76], [28.45, 30.97], [28.0, 31.0], [27.7, 31.1], [27.42, 31.14], [27.26, 31.3]]);

const [mx, my] = at([27.24, 31.35]);
const [ax, ay] = at([29.92, 31.19]);
const [cx, cy] = at([31.24, 30.05]);

export default function Where({ words }) {
  return (
    <Reveal id="where" className={s.where}>
      <TornEdge seed={29} />
      <div className="wrap">
        <div className={s.top}>
          <div className={s.words}>
            <h2 data-reveal>{words.title}</h2>
            <p data-reveal style={{ '--i': 1 }}>{words.text}</p>
            <dl data-reveal style={{ '--i': 2 }}>
              <div><dt>{words.fromAlex}</dt><dd>{words.alexDistance}</dd></div>
              <div><dt>{words.fromCairo}</dt><dd>{words.cairoDistance}</dd></div>
            </dl>
            <p data-reveal style={{ '--i': 3 }}>{words.ride}</p>
          </div>

          <svg className={s.map} viewBox="0 0 1000 440" data-reveal role="img" aria-label={`${words.matrouh}, ${words.alexandria}, ${words.cairo}`}>
            <rect width="1000" height="440" className={s.sea} />
            <g className={s.waves}>
              {[[60, 40], [250, 34], [400, 104], [620, 100], [760, 40], [900, 74], [40, 84]].map(([x, y]) => (
                <path key={x} d={`M${x} ${y}q9-9 18 0t18 0 18 0`} />
              ))}
            </g>
            <path d={`${COAST}L1040 460L-60 460Z`} className={s.land} />
            <path d={COAST} className={s.shore} />
            <path d={NILE} className={s.nile} />
            <path d={NILE_EAST} className={s.nile} />
            <path d={ROAD} className={s.road} pathLength="1" />
            <text x="560" y="62" className={s.seaName}>{words.sea}</text>
            <g className={s.city}>
              <circle cx={ax} cy={ay} r="7" />
              <text x={ax + 4} y={ay - 18}>{words.alexandria}</text>
              <circle cx={cx} cy={cy} r="7" />
              <text x={cx + 8} y={cy + 38}>{words.cairo}</text>
            </g>
            <g className={s.home}>
              <path d={`M${mx} ${my}c-15-20-24-31-24-44a24 24 0 0 1 48 0c0 13-9 24-24 44Z`} />
              <circle cx={mx} cy={my - 44} r="9" />
              <text x={mx - 38} y={my - 60}>{words.matrouh}</text>
            </g>
          </svg>
        </div>

        <h2 className={s.stepsTitle} data-reveal>{words.stepsTitle}</h2>
        <ol className={s.steps}>
          {words.steps.map((step, i) => (
            <li key={step.title} data-reveal style={{ '--i': i }}>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </Reveal>
  );
}
