/** A vehicle seen from the side, as long as it has seats: a car, a minibus, a microbus or a bus. */
export default function VehicleDrawing({ seats, taxi = false }) {
  const kind = seats <= 5 ? 'car' : seats <= 9 ? 'van' : seats <= 20 ? 'microbus' : 'bus';
  const { body, stripe, windows, wheels, width } = SHAPES[kind];
  return (
    <svg viewBox={`0 0 ${width} 96`} width={width} height="96" aria-hidden="true">
      {taxi && <path d="M62 12h26v9H62Z" fill="#0d1b2a" />}
      <path d={body} fill={taxi ? '#ffc20e' : '#fff'} stroke="#1b1f3a" strokeWidth="2.5" strokeLinejoin="round" />
      <path d={stripe} fill="#a3123a" />
      <path d={windows} fill="#0d1b2a" />
      {wheels.map((x) => (
        <g key={x}>
          <circle cx={x} cy="78" r="12" fill="#12142a" />
          <circle cx={x} cy="78" r="5" fill="#cfd6da" />
        </g>
      ))}
    </svg>
  );
}

const box = (count, from, step, w, h) => Array.from({ length: count }, (_, i) => `M${from + i * step} 22h${w}v${h}h-${w}Z`).join('');

const SHAPES = {
  car: {
    width: 170,
    body: 'M8 78V58q0-9 10-10l20-4 20-19q4-4 11-4h32q8 0 13 6l15 17 21 4q12 2 12 12v18Z',
    stripe: 'M9 62h152v5H9Z',
    windows: 'M50 43l13-13q3-3 7-3h12v16Zm38 0V27h11q6 0 9 4l10 12Z',
    wheels: [42, 128],
  },
  van: {
    width: 196,
    body: 'M8 78V26q0-10 10-10h108q9 0 15 8l19 24 17 5q11 3 11 13v12Z',
    stripe: 'M9 58h178v5H9Z',
    windows: `${box(3, 18, 34, 28, 24)}M120 22h8q5 0 8 4l15 20h-31Z`,
    wheels: [44, 150],
  },
  microbus: {
    width: 236,
    body: 'M8 78V20q0-10 10-10h166q10 0 14 9l14 30 9 4q7 3 7 11v14Z',
    stripe: 'M9 58h218v5H9Z',
    windows: `${box(5, 18, 32, 26, 24)}M180 22h7q5 0 7 4l9 20h-23Z`,
    wheels: [46, 190],
  },
  bus: {
    width: 320,
    body: 'M8 78V16q0-10 10-10h278q12 0 13 12l3 38v22Z',
    stripe: 'M9 60h303v6H9Z',
    windows: `${box(8, 18, 33, 28, 26)}M284 22h10q4 0 5 4l2 22h-17Z`,
    wheels: [56, 230, 262],
  },
};
