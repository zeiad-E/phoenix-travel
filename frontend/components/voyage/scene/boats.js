import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '@/lib/motion';
import { Bag, paint } from './kit';

const WHITE = '#f6f4ef';
const CRIMSON = '#a3123a';
const TEAK = '#c4935a';
const BRAND = ['#5e1a55', '#a3123a', '#f28c1e', '#ffc20e'].map((c) => new THREE.Color(c));

const brandAt = (t) => {
  const k = clamp(t) * (BRAND.length - 1);
  const i = Math.min(BRAND.length - 2, Math.floor(k));
  return new THREE.Color().lerpColors(BRAND[i], BRAND[i + 1], k - i);
};

/* ---------- the hull: bow towards +x, 1 unit = 1 metre ---------- */
const LENGTH = 26;
const sheer = (t) => 2.05 + 1.75 * Math.pow(t, 2.6);
const keel = (t) => -1.2 + 1.3 * smoothstep(0.72, 1, t);
const beam = (t) => 3.2 * (t < 0.5 ? lerp(0.9, 1, smoothstep(0, 0.45, t)) : Math.max(0.012, 1 - Math.pow((t - 0.5) / 0.5, 2.5)));

/** A point on the hull: t from stern to bow, y height, side -1 or 1, `out` a little off the skin. */
function hullAt(t, y, side, out = 0) {
  const v = clamp((y - keel(t)) / (sheer(t) - keel(t)));
  const half = beam(t) * Math.pow(v, lerp(0.3, 1.15, Math.pow(t, 3)));
  return [-13 + LENGTH * t - (1 - v) * 3.4 * Math.pow(t, 7) + (v * 0.5 - 0.5) * (t === 0 ? 1 : 0), y, side * (half + out)];
}

const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

/** A band along both sides of the hull between two heights. */
function band(bag, from, to, low, high, color, out = 0.025) {
  for (const side of [-1, 1]) {
    bag.skin(steps(40).map((s) => {
      const t = lerp(from, to, s);
      return [0, 0.5, 1].map((k) => hullAt(t, lerp(low(t), high(t), k), side, out));
    }), color);
  }
}

/** The outline of a deck or cabin: square at the back, rounded to a nose in front. */
function outline(x0, x1, half, y, blunt = 3.2) {
  const side = steps(22).map((s) => {
    const x = lerp(x0, x1, 1 - Math.pow(1 - s, 1.7));
    return [x, y, half * Math.pow(Math.max(0, 1 - Math.pow((x - x0) / (x1 - x0), blunt)), 0.5)];
  });
  return [...side.map(([x, h, z]) => [x, h, -z]), ...side.reverse().slice(1)];
}

function cabin(body, glass, { x0, x1, half, y, height, rake }) {
  const ring = (k, out = 0) => outline(x0 + 0.25 * k - out, x1 - rake * k + out, half * (1 - 0.05 * k) + out, y + height * k);
  body.skin([ring(0), ring(1)], WHITE, true);
  // tinted windows in panels, so the white frame shows between them
  const low = ring(0.34, 0.03);
  const high = ring(0.84, 0.03);
  const n = low.length;
  const pane = (from, to) => glass.skin([low.slice(from, to), high.slice(from, to)], '#0d1b2a');
  pane(2, 10); pane(10, 16); pane(16, n - 16); pane(n - 17, n - 10); pane(n - 11, n - 2);
  for (const j of [9, 15, n - 16, n - 10]) body.tube([low[j], high[j]], 0.07, WHITE, 1, 4);
}

function slab(bag, x0, x1, half, y, thick = 0.16, color = WHITE) {
  const low = outline(x0, x1, half, y);
  const high = outline(x0, x1, half, y + thick);
  bag.skin([low, high], color, true).lid(low, color).lid(high, color);
}

function railing(bag, points, height = 0.95) {
  for (const k of [0.5, 1]) bag.tube(points.map(([x, y, z]) => [x, y + height * k, z]), 0.028, '#dfe5ea', points.length * 2, 4);
  points.forEach(([x, y, z], i) => i % 2 === 0 && bag.post(x, y, z, 0.022, height, '#dfe5ea', 0.022, 4));
}

/** The three-deck day yacht from the client's flyers, in the colours of the phoenix. */
export function makeYacht(birdTexture) {
  const body = new Bag();
  const glass = new Bag();
  const life = new Bag();

  // hull
  body.skin(steps(46).map((t) => {
    const heights = steps(9).map((k) => lerp(keel(t), sheer(t), k));
    return [...heights.map((y) => hullAt(t, y, -1)).reverse(), ...heights.slice(1).map((y) => hullAt(t, y, 1))];
  }), WHITE);
  const stern = steps(8).map((k) => hullAt(0, lerp(keel(0), sheer(0), k), -1));
  body.lid([...stern.reverse(), ...steps(8).slice(1).map((k) => hullAt(0, lerp(keel(0), sheer(0), k), 1))], WHITE);
  body.skin(steps(30).map((t) => [hullAt(t * 0.985, sheer(t) - 0.5, -1, -0.04), hullAt(t * 0.985, sheer(t) - 0.5, 1, -0.04)]), TEAK);
  band(body, 0, 0.995, (t) => keel(t) + 0.02, () => 0.2, CRIMSON);
  // the stripe: a feather that opens towards the bow
  band(body, 0.03, 0.985, (t) => sheer(t) - 0.75 - 0.5 * Math.pow(t, 1.5), (t) => sheer(t) - 0.62 + 0.24 * Math.pow(t, 2), (x) => brandAt((x + 13) / 26), 0.03);
  band(glass, 0.3, 0.72, (t) => sheer(t) - 1.42, (t) => sheer(t) - 1.02, '#0d1b2a', 0.03);
  for (const side of [-1, 1]) body.tube(steps(24).map((t) => hullAt(t * 0.995, sheer(t * 0.995), side, 0.02)), 0.07, '#e9e4da', 60, 5);

  // cabins and decks
  cabin(body, glass, { x0: -7.4, x1: 7.6, half: 2.45, y: 1.6, height: 2.6, rake: 2.6 });
  slab(body, -11.6, 6.4, 2.95, 4.2);
  cabin(body, glass, { x0: -4.6, x1: 3.9, half: 2.05, y: 4.36, height: 2.2, rake: 1.7 });
  slab(body, -9.4, 3.6, 2.5, 6.56);
  slab(body, -6.4, 0.6, 2.05, 8.85, 0.14);
  for (const z of [-1, 1]) {
    for (const x of [-11, -8.9]) body.post(x, 1.6, z * 2.55, 0.06, 2.6, WHITE);
    for (const x of [-9, -6.8]) body.post(x, 4.36, z * 2.15, 0.055, 2.2, WHITE);
    body.tube([[-5.6, 6.7, z * 1.8], [-5.0, 7.8, z * 1.8], [-4.5, 8.9, z * 1.75]], 0.09, WHITE);
    body.tube([[1.1, 6.7, z * 1.6], [0.5, 7.8, z * 1.6], [-0.2, 8.9, z * 1.55]], 0.09, WHITE);
  }
  // mast
  body.tube([[-3.4, 9, 0], [-3.9, 10.2, 0], [-4.1, 11.2, 0]], 0.09, WHITE);
  body.box(-3.7, 10, 0, 0.3, 0.12, 1.7, WHITE).ball(-2.2, 9.35, 0.7, 0.36, WHITE).ball(-2.2, 9.35, -0.7, 0.36, WHITE);

  // railings
  const edge = (x0, x1, half, y) => outline(x0, x1, half, y);
  railing(body, edge(-11.4, 6.2, 2.85, 4.36));
  railing(body, edge(-9.2, 3.4, 2.4, 6.72));
  for (const side of [-1, 1]) railing(body, steps(12).map((s) => hullAt(lerp(0.52, 0.985, s), sheer(lerp(0.52, 0.985, s)), side, -0.08)), 0.8);

  // life rings, sun beds, people
  for (const [x, y, z] of [[-3, 5, 2.98], [2, 5, 2.92], [-3, 5, -2.98], [2, 5, -2.92]]) {
    life.add(new THREE.TorusGeometry(0.3, 0.09, 6, 16).translate(x, y - 0.1, z), '#f2601e');
  }
  for (const z of [-1.1, 0, 1.1]) life.box(7.6, 2.55, z, 1.9, 0.16, 0.75, '#f3e8d2').box(6.9, 2.72, z, 0.5, 0.18, 0.7, '#f28c1e');
  const shirts = ['#f28c1e', '#ffffff', '#2bb5c8', '#ffc20e', '#a3123a', '#f4d9c0', '#3a63b8'];
  [
    [-10.2, 4.36, 1.9], [-9.4, 4.36, 2.3], [-8.2, 4.36, -2.1], [-10.6, 4.36, -1.2], [4.7, 4.36, 0.9], [5, 4.36, -0.4],
    [-7.8, 6.72, 1.9], [-6.9, 6.72, 2], [-8.4, 6.72, -0.6], [2.3, 6.72, 0.8], [2.5, 6.72, -0.6], [-7.4, 6.72, -1.9],
    [10.2, 2.75, 0.3], [-10, 1.6, 0.8],
  ].forEach(([x, y, z], i) => life.person(x, y, z, shirts[i % shirts.length]));

  const group = new THREE.Group();
  const white = paint({ roughness: 0.34 });
  group.add(body.mesh(white), glass.mesh(paint({ roughness: 0.08, metalness: 0.55 })), life.mesh(paint()));

  // the phoenix on both sides of the upper cabin roof
  const badge = new THREE.MeshBasicMaterial({ map: birdTexture, transparent: true, side: THREE.DoubleSide, toneMapped: false });
  for (const side of [-1, 1]) {
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), badge);
    const [x, y, z] = hullAt(0.845, sheer(0.845) - 1.32, side, 0.06);
    mark.position.set(x, y, z);
    mark.rotation.set(side * -0.24, side > 0 ? 0.36 : Math.PI - 0.36, 0, 'YXZ');
    group.add(mark);
  }
  group.userData.badge = badge;
  return group;
}

/** The open boat that pulls the parasail. */
export function makeSpeedboat() {
  const bag = new Bag();
  bag.at(0, 0, 0, 0, 0.32);
  bag.skin(steps(30).map((t) => {
    const heights = steps(7).map((k) => lerp(keel(t), sheer(t), k));
    return [...heights.map((y) => hullAt(t, y, -1)).reverse(), ...heights.slice(1).map((y) => hullAt(t, y, 1))];
  }), WHITE);
  bag.lid([...steps(6).map((k) => hullAt(0, lerp(keel(0), sheer(0), k), -1)).reverse(), ...steps(6).slice(1).map((k) => hullAt(0, lerp(keel(0), sheer(0), k), 1))], WHITE);
  bag.skin(steps(20).map((t) => [hullAt(t * 0.98, sheer(t) - 0.7, -1, -0.05), hullAt(t * 0.98, sheer(t) - 0.7, 1, -0.05)]), '#e6dcc8');
  band(bag, 0.02, 0.98, (t) => sheer(t) - 1.1, (t) => sheer(t) - 0.35, '#f28c1e', 0.05);
  bag.at();
  bag.box(0.4, 1, 0, 0.8, 0.7, 0.9, WHITE).box(0.75, 1.5, 0, 0.06, 0.5, 1.2, '#9cc7d8');
  bag.tube([[-2.2, 0.6, -0.8], [-2.4, 2.3, -0.5], [-2.4, 2.3, 0.5], [-2.2, 0.6, 0.8]], 0.05, '#dfe5ea');
  bag.person(-0.4, 0.5, 0.2, '#a3123a').person(-1.5, 0.5, -0.4, '#2bb5c8');
  const group = new THREE.Group();
  group.add(bag.mesh(paint({ roughness: 0.4 })));
  return group;
}

/** The parasail in the logo's colours, with two people under it. Origin: where the people hang. */
export function makeParasail() {
  const bag = new Bag();
  const gores = 14;
  const colors = ['#a3123a', '#f28c1e', '#ffc20e', '#5e1a55', '#f7f2e8', '#2bb5c8', '#ffc20e'];
  const R = 6.2;
  const point = (g, k, puff) => {
    const a = (g / gores) * Math.PI * 2;
    const tilt = k * 1.32;
    const r = R * Math.sin(tilt) * (1 + puff);
    return [Math.cos(a) * r, 9.4 + R * 0.78 * Math.cos(tilt) - (k === 1 ? 0.35 * puff * 12 : 0), Math.sin(a) * r];
  };
  for (let g = 0; g < gores; g++) {
    bag.skin(steps(9).map((k) => steps(5).map((s) => point(g + s, k, Math.sin(s * Math.PI) * 0.055 * k))), colors[g % colors.length]);
    const rim = point(g, 1, 0);
    const hand = [Math.sign(rim[0]) * 0.9, 1.9, 0];
    bag.add(line(rim, hand, 0.014), '#f1ede4');
  }
  bag.add(line([-1.25, 1.9, 0], [1.25, 1.9, 0], 0.04), '#33384a');
  for (const [x, shirt] of [[-0.5, '#f28c1e'], [0.5, '#2bb5c8']]) {
    bag.post(x, -0.35, 0, 0.17, 0.75, shirt, 0.24).ball(x, 0.62, 0, 0.17, '#b98258');
    for (const leg of [-0.1, 0.1]) bag.tube([[x + leg, -0.3, 0], [x + leg, -0.62, 0.32], [x + leg, -1.12, 0.36]], 0.08, '#b98258', 6);
    for (const arm of [-0.24, 0.24]) bag.add(line([x + arm, 0.3, 0], [x + arm * 1.3, 1.9, 0], 0.05), '#b98258');
  }
  const group = new THREE.Group();
  group.add(bag.mesh(paint({ roughness: 0.7 })));
  return group;
}

/** The red sports car that drives on the sea (from the client's video). Nose towards +x. */
export function makeWaterCar() {
  const bag = new Bag();
  const red = '#d3121c';
  const top = [[-2.3, 0.75], [-2.2, 1.08], [-1.3, 1.12], [-0.75, 1.05], [0.7, 0.98], [1.5, 0.88], [2.3, 0.6], [2.45, 0.42]];
  bag.skin(top.map(([x, y]) => {
    const w = 0.98 * (x > 1 ? 1 - (x - 1) * 0.14 : 1);
    return [[x, 0.18, -w * 0.9], [x, y * 0.72, -w], [x, y, -w * 0.72], [x, y + 0.02, 0], [x, y, w * 0.72], [x, y * 0.72, w], [x, 0.18, w * 0.9]];
  }), red);
  bag.box(0.1, 0.2, 0, 4.7, 0.3, 1.7, '#15171d').box(-0.35, 1.02, 0, 1.3, 0.1, 1.3, '#15171d');
  bag.skin([[[0.95, 0.95, -0.75], [0.95, 0.95, 0.75]], [[0.45, 1.42, -0.6], [0.45, 1.42, 0.6]]], '#8fb3c4');
  for (const z of [-0.28, 0.28]) bag.skin([-1.9, 1, 2.35].map((x, i) => [[x, [1.13, 0.98, 0.62][i] + 0.012, z - 0.1], [x, [1.13, 0.98, 0.62][i] + 0.012, z + 0.1]]), '#15171d');
  for (const z of [-0.6, 0.6]) bag.post(-2.1, 1.05, z, 0.04, 0.42, '#15171d');
  bag.box(-2.15, 1.5, 0, 0.45, 0.05, 1.8, '#15171d');
  for (const x of [-1.45, 1.5]) {
    for (const z of [-0.95, 0.95]) {
      bag.add(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 18).rotateX(Math.PI / 2).translate(x, 0.42, z), '#15171d');
      bag.add(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 10).rotateX(Math.PI / 2).translate(x, 0.42, z), '#8d929c');
    }
  }
  bag.person(-0.3, 0.55, -0.35, '#ffc20e', '#15171d', true).person(-0.3, 0.55, 0.35, '#f7f2e8', '#15171d', true);
  const group = new THREE.Group();
  group.add(bag.mesh(paint({ roughness: 0.3 })));
  return group;
}

function line(a, b, r) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, from.distanceTo(to), 5, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  return g.translate(...from.add(to).multiplyScalar(0.5).toArray());
}
