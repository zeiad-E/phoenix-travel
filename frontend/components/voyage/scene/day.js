import * as THREE from 'three';
import { lerp } from '@/lib/motion';

/**
 * The day, by scroll position (0 = sunrise, 1 = late night). Every row is a moment; the scene blends
 * between the two rows around the current position.
 */
const HOURS = [
  // p     sky: top, middle, horizon              sun: from, colour, power    ambient  sea: deep, shallow     stars
  [0.0, '#3b2363', '#c4506f', '#ffb765', [0.0, 0.1, -1.0], '#ffb27a', 1.7, 0.85, '#1b3f6e', '#2f8fa3', 0.12],
  [0.09, '#4a3f86', '#dd7a7c', '#ffc985', [0.1, 0.18, -1.0], '#ffc58f', 2.1, 1.0, '#17608a', '#33a9b4', 0],
  [0.2, '#1f74c4', '#7cc3ea', '#e4f2f2', [0.75, 0.62, 0.55], '#fff0d8', 3.0, 1.35, '#08799c', '#27c0c6', 0],
  [0.42, '#1566b4', '#5fb6ea', '#d3f0fa', [0.4, 0.78, -0.72], '#fffaf0', 3.3, 1.5, '#0687a6', '#38d6cf', 0],
  [0.6, '#4f86c9', '#f3bd97', '#ffd592', [-0.75, 0.42, -0.6], '#ffd6a0', 3.2, 1.25, '#12799a', '#3cc4bf', 0],
  [0.7, '#4b3f7e', '#e2705f', '#ffa24a', [-0.95, 0.13, -0.25], '#ff9a5c', 2.2, 0.8, '#234a73', '#3a8f9f', 0.05],
  [0.79, '#0b0e2a', '#1d1f4a', '#5b2c55', [-0.4, 0.7, -0.5], '#8ea6ff', 0.55, 0.42, '#0b1a3a', '#123d5c', 0.9],
  [1.0, '#070a20', '#12163a', '#2c1d45', [-0.3, 0.75, -0.5], '#8ea6ff', 0.5, 0.38, '#081430', '#0f3350', 1],
].map(([p, top, mid, horizon, sun, sunColor, power, ambient, deep, shallow, stars]) => ({
  p,
  top: new THREE.Color(top),
  mid: new THREE.Color(mid),
  horizon: new THREE.Color(horizon),
  sun: new THREE.Vector3(...sun).normalize(),
  sunColor: new THREE.Color(sunColor),
  power,
  ambient,
  deep: new THREE.Color(deep),
  shallow: new THREE.Color(shallow),
  stars,
}));

const now = {
  top: new THREE.Color(),
  mid: new THREE.Color(),
  horizon: new THREE.Color(),
  sun: new THREE.Vector3(),
  sunColor: new THREE.Color(),
  deep: new THREE.Color(),
  shallow: new THREE.Color(),
  power: 0,
  ambient: 0,
  stars: 0,
};

/** The light at one moment of the day. Always returns the same object, refilled. */
export function dayAt(p) {
  let i = 0;
  while (i < HOURS.length - 2 && p > HOURS[i + 1].p) i++;
  const a = HOURS[i];
  const b = HOURS[i + 1];
  const t = Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p)));
  for (const key of ['top', 'mid', 'horizon', 'sunColor', 'deep', 'shallow']) now[key].lerpColors(a[key], b[key], t);
  now.sun.lerpVectors(a.sun, b.sun, t).normalize();
  for (const key of ['power', 'ambient', 'stars']) now[key] = lerp(a[key], b[key], t);
  return now;
}
