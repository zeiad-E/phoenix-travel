import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '@/lib/motion';
import { Bag, paint, seeded } from './kit';
import { shoreZ } from './glsl';

/** The camp sits in a hollow between the dunes. */
export const CAMP = { x: 6, z: 520 };
const TOWN_Y = 2.6;
const SHIRTS = ['#f4ead6', '#f28c1e', '#2bb5c8', '#ffffff', '#ffc20e', '#a3123a'];

/** Height of the ground: beach, flat town, then dunes. */
export function groundY(x, z) {
  const s = z - shoreZ(x);
  if (s < 0) return s * 0.055;
  const beach = TOWN_Y * smoothstep(0, 38, s);
  const ridge = (v) => 1 - Math.abs(Math.sin(v));
  const bend = Math.sin(x * 0.012) * 26 + Math.sin(x * 0.005 + 2) * 40;
  const dunes = Math.pow(ridge((z + bend) * 0.019), 1.7) * 17 + Math.pow(ridge((z * 0.6 + x * 0.55) * 0.017 + 1), 2) * 10;
  const d = Math.hypot(x - CAMP.x, z - CAMP.z);
  const hollow = smoothstep(48, 120, d);
  const far = smoothstep(150, 230, s);
  return beach + far * lerp(1.2, dunes, hollow);
}

export function makeGround(fine) {
  const nx = fine ? 210 : 130;
  const nz = fine ? 190 : 120;
  const position = [];
  const color = [];
  const index = [];
  const c = new THREE.Color();
  const wet = new THREE.Color('#c9ad7c');
  const white = new THREE.Color('#f7ecd4');
  const street = new THREE.Color('#d8cdb8');
  const dune = new THREE.Color('#e6b06a');
  for (let i = 0; i <= nz; i++) {
    const z = 168 + Math.pow(i / nz, 1.35) * 900;
    for (let j = 0; j <= nx; j++) {
      const u = (j / nx) * 2 - 1;
      const x = Math.sign(u) * Math.pow(Math.abs(u), 1.5) * 760;
      position.push(x, groundY(x, z), z);
      const s = z - shoreZ(x);
      c.lerpColors(wet, white, smoothstep(1, 7, s));
      c.lerp(street, smoothstep(36, 44, s)).lerp(dune, smoothstep(135, 190, s));
      color.push(c.r, c.g, c.b);
      if (i < nz && j < nx) {
        const a = i * (nx + 1) + j;
        index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  // wind ripples and grains, so the sand is not a flat colour close to the camera
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSand = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSand;
        float sh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float sn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float far = exp(-length(vViewPosition) / 60.);
        float wind = sin(vSand.z * 5.2 + sn(vSand.xz * .35) * 9. + vSand.x * .8);
        diffuseColor.rgb *= 1. + (wind * .045 + (sn(vSand.xz * 14.) - .5) * .12) * far + (sn(vSand.xz * .09) - .5) * .1;`);
  };
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}

/* ---------- the town ---------- */

/** Plain blocks behind the beach. Windows are drawn by the shader and light up at night. */
export function makeTown(count) {
  const random = seeded(41);
  const night = { value: 0 };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vSide; varying float vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vAt = position * size; vSide = normal; vSeed = instanceMatrix[3].x * .37 + instanceMatrix[3].z;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight; varying vec3 vAt; varying vec3 vSide; varying float vSeed;
        float wh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 wall = vec2(abs(vSide.x) > .5 ? vAt.z : vAt.x, vAt.y) / vec2(3.3, 3.1);
        vec2 room = floor(wall), at = abs(fract(wall) - .5);
        float window = (1. - step(.24, at.x)) * (1. - step(.27, at.y)) * step(abs(vSide.y), .5);
        float slab = step(.44, at.y) * step(abs(vSide.y), .5);
        diffuseColor.rgb *= 1. - slab * .12;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .22, .28), window * .8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1., .62, .26) * window * step(.62, wh(room + vSeed)) * uNight * 1.5;`);
  };
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, count);
  const tones = ['#f3ecdc', '#fbf7ee', '#e8d3ae', '#efc9a0', '#e3dccf', '#f0dcc0', '#dcc3a4'];
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    let x, s;
    do {
      x = (random() * 2 - 1) * 620;
      s = 58 + random() * 78;
    } while (Math.abs(x - 14) < 46 && s < 92);
    const h = 9 + random() * random() * 22;
    const y = TOWN_Y + h / 2 - 0.4;
    m.makeScale(12 + random() * 10, h, 11 + random() * 6).setPosition(x, y, shoreZ(x) + s);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, new THREE.Color(tones[Math.floor(random() * tones.length)]));
  }
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return { mesh, night };
}

/** The apartment houses the camera visits, with balconies like in the client's photos. */
export function makeApartments() {
  const wall = new Bag();
  const glow = new Bag();
  const random = seeded(7);
  const house = (x, bays, floors, tone, trim, setback) => {
    const w = bays * 4.6;
    const front = shoreZ(x) + setback;
    const h = floors * 3.2 + 1;
    wall.box(x, TOWN_Y + h / 2, front + 7, w, h, 14, tone);
    wall.box(x, TOWN_Y + h + 0.25, front + 7, w + 0.5, 0.5, 14.5, trim);
    for (let f = 0; f < floors; f++) {
      const y = TOWN_Y + 1 + f * 3.2;
      for (let b = 0; b < bays; b++) {
        const cx = x - w / 2 + 2.3 + b * 4.6;
        wall.box(cx, y + 1.25, front - 0.02, 2.5, 2.4, 0.1, '#33414f');
        (random() < 0.55 ? glow : wall).box(cx + 0.5, y + 1.2, front - 0.08, 1.2, 2.2, 0.06, '#7c93a0');
        const curtain = ['#2f63a8', '#f28c1e', '#f3ede0', '#1f8fa3'][Math.floor(random() * 4)];
        wall.box(cx - 0.75, y + 1.25, front - 0.12, 0.75, 2.3, 0.08, curtain);
        // balcony: floor, solid front with a rail, side walls
        wall.box(cx, y - 0.08, front - 1, 4.2, 0.18, 2.1, trim);
        wall.box(cx, y + 0.36, front - 2, 4.2, 0.72, 0.12, tone);
        for (const sx of [-2.04, 2.04]) wall.box(cx + sx, y + 0.36, front - 1, 0.12, 0.72, 2, tone);
        wall.box(cx, y + 1, front - 2, 4.2, 0.06, 0.08, '#5a4a3c');
        for (let r = 0; r < 7; r++) wall.box(cx - 1.95 + r * 0.65, y + 0.86, front - 2, 0.04, 0.3, 0.04, '#5a4a3c');
        if (random() < 0.4) wall.person(cx - 0.4 + random(), y, front - 1.2, ['#f28c1e', '#ffffff', '#2bb5c8', '#a3123a'][Math.floor(random() * 4)]);
        else wall.box(cx + 0.9, y + 0.35, front - 1.1, 0.6, 0.7, 0.6, '#c4935a');
        if (random() < 0.35) wall.skin([[[cx - 2.1, y + 2.75, front], [cx + 2.1, y + 2.75, front]], [[cx - 2.1, y + 2.3, front - 1.9], [cx + 2.1, y + 2.3, front - 1.9]]], (px) => STRIPES[Math.floor((px + 400) / 0.6) % 2]);
      }
    }
    // the roof every house in town has: water tanks and dishes
    for (let k = 0; k < bays; k++) wall.post(x - w / 2 + 2.6 + k * 4, TOWN_Y + h + 0.5, front + 6 + random() * 4, 0.8, 1.7, '#cfd6da', 0.8, 12);
    wall.add(new THREE.SphereGeometry(0.8, 12, 5, 0, Math.PI * 2, 0, 0.9).rotateX(-2.2).translate(x, TOWN_Y + h + 1.6, front + 2), '#e6e6e2');
  };
  house(-14, 3, 5, '#f6e3b8', '#fff8ea', 42);
  house(6, 4, 6, '#fbf4e6', '#a3123a', 46);
  house(27, 3, 5, '#f0a77c', '#fff3e2', 42);
  house(46, 3, 4, '#f7efe0', '#1f8fa3', 47);
  const night = paint({ emissive: '#ffa94d', emissiveIntensity: 0, roughness: 0.4 });
  const group = new THREE.Group();
  group.add(wall.mesh(paint({ roughness: 0.92 })), glow.mesh(night, { cast: false }));
  return { group, night };
}
const STRIPES = [new THREE.Color('#fbf4e6'), new THREE.Color('#f28c1e')];

/* ---------- the beach ---------- */
export function makeBeach() {
  const random = seeded(19);
  const group = new THREE.Group();

  const things = new Bag();
  const tops = ['#a3123a', '#fbf7ee', '#ffc20e', '#2bb5c8', '#f28c1e', '#fbf7ee'].map((c) => new THREE.Color(c));
  for (let i = 0; i < 74; i++) {
    const x = -84 + (i % 25) * 7.6 + random() * 2.4;
    const s = 11 + Math.floor(i / 25) * 7.4 + random() * 1.6;
    const z = shoreZ(x) + s;
    const y = groundY(x, z);
    const [a, b] = [tops[i % 6], tops[(i * 5 + 1) % 6]];
    things.at(x, y, z, random() * 3);
    things.post(0, 0, 0, 0.045, 2.5, '#f1ede4', 0.045, 5);
    for (let g = 0; g < 8; g++) {
      const p = (k, r, h) => [Math.cos(((g + k) / 8) * Math.PI * 2) * r, h, Math.sin(((g + k) / 8) * Math.PI * 2) * r];
      things.skin([[p(0, 0.02, 2.72), p(1, 0.02, 2.72)], [p(0, 1.55, 2.16), p(1, 1.55, 2.16)], [p(0, 1.58, 1.98), p(1, 1.58, 1.98)]], () => (g % 2 ? a : b));
    }
    things.at(x, y, z, -0.1 + random() * 0.2);
    for (const side of [-1, 1]) {
      things.box(side * 0.95, 0.3, 0.1, 0.62, 0.09, 1.5, '#fdf8ec').skin([[[side * 0.95 - 0.31, 0.32, 0.84], [side * 0.95 + 0.31, 0.32, 0.84]], [[side * 0.95 - 0.31, 0.85, 1.35], [side * 0.95 + 0.31, 0.85, 1.35]]], '#fdf8ec');
    }
    if (random() < 0.42) things.person(1.8 - random() * 3.6, 0, -1.4 - random() * 2, ['#2bb5c8', '#f28c1e', '#ffffff', '#a3123a'][i % 4]);
  }
  things.at();
  // sea wall and lamps along the promenade
  const lamps = [];
  for (let x = -230; x < 250; x += 12) {
    const z = shoreZ(x) + 36;
    things.box(x + 6, TOWN_Y + 0.35, (z + shoreZ(x + 12) + 36) / 2, 12.2, 0.9, 0.5, '#f4ead6', Math.atan2(z - shoreZ(x + 12) - 36, 12));
    things.post(x, TOWN_Y, z + 1.2, 0.07, 5, '#4b5563', 0.05, 6);
    lamps.push([x, TOWN_Y + 5.1, z + 1.2]);
  }
  group.add(things.mesh(paint({ roughness: 0.8 })));

  // palms
  const palm = new Bag();
  palm.tube([[0, 0, 0], [0.25, 2.4, 0], [0.35, 4.8, 0.1], [0.2, 7, 0.1]], 0.2, '#8a6a48', 10, 6);
  for (let f = 0; f < 15; f++) {
    const a = f * 2.4;
    const lift = 0.75 - (f / 15) * 1.25;
    const rib = steps(6).map((k) => {
      const r = k * 3.3;
      return [0.2 + Math.cos(a) * r, 7 + lift * r - k * k * 1.9, 0.1 + Math.sin(a) * r, 0.5 * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) + 0.04];
    });
    palm.skin(rib.map(([x, y, z, w]) => [
      [x - Math.sin(a) * w, y - w * 0.55, z + Math.cos(a) * w], [x, y, z], [x + Math.sin(a) * w, y - w * 0.55, z - Math.cos(a) * w],
    ]), f % 2 ? '#4c7f3a' : '#6b9a45');
  }
  const one = palm.mesh(paint({ roughness: 0.75 }));
  const palms = new THREE.InstancedMesh(one.geometry, one.material, 34);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 34; i++) {
    const x = -150 + i * 9.4 + random() * 4;
    const k = 0.85 + random() * 0.45;
    m.makeRotationY(random() * 6).scale(new THREE.Vector3(k, k, k)).setPosition(x, TOWN_Y - 0.1, shoreZ(x) + 38.6);
    palms.setMatrixAt(i, m);
  }
  palms.castShadow = true;
  palms.frustumCulled = false;
  group.add(palms);
  return { group, lamps };
}
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

/* ---------- the desert camp ---------- */
export function makeCamp() {
  const y0 = groundY(CAMP.x, CAMP.z);
  const cloth = new Bag();
  const wood = new Bag();
  const bulbs = [];
  const C = (hex) => new THREE.Color(hex);

  // the long Bedouin tent: dark goat hair, open to the fire
  const bands = [C('#2a1c1c'), C('#3a2624'), C('#7d1531'), C('#e9d8b4'), C('#7d1531'), C('#2a1c1c'), C('#2a1c1c'), C('#c8671f')];
  const weave = (x) => bands[Math.floor((x + 100) / 0.85) % bands.length];
  const sag = (x) => 0.45 * Math.pow(Math.sin(((x + 11) / 5.5) * Math.PI), 2);
  const roof = [[-3.4, 2.5], [-1.6, 3.2], [0, 3.7], [2, 3], [4, 1.7], [4.6, 0]];
  const tent = (cx, cz, turn) => {
    cloth.at(CAMP.x + cx, y0, CAMP.z + cz, turn);
    wood.at(CAMP.x + cx, y0, CAMP.z + cz, turn);
    cloth.skin(steps(44).map((s) => {
      const x = lerp(-11, 11, s);
      return roof.map(([z, y]) => [x, Math.max(0, y - sag(x) * (y > 1 ? 1 : 0)), z]);
    }), weave);
    cloth.box(0, 1.2, 4.2, 21.6, 2.4, 0.06, '#7d1531');
    for (const [y, h, c] of [[2.1, 0.16, '#e2b867'], [1.75, 0.3, '#2a1c1c'], [1.4, 0.16, '#e9d8b4']]) cloth.box(0, y, 4.14, 21.6, h, 0.06, c);
    for (const x of [-11, -5.5, 0, 5.5, 11]) {
      wood.post(x, 0, -3.4, 0.07, 2.5, '#6e4f33');
      wood.post(x, 0, 0, 0.08, 3.7, '#6e4f33');
      wood.add(cord([x, 2.5, -3.4], [x * 1.04, 0, -6.2]), '#c9b48b');
    }
    for (let i = 0; i < 6; i++) cloth.box(-8.5 + i * 3.4, 0.24, 2.6, 2.6, 0.42, 1, ['#a3123a', '#c8671f', '#5e1a55'][i % 3]).box(-8.5 + i * 3.4, 0.75, 3.2, 2.4, 0.7, 0.4, ['#e2b867', '#a3123a', '#e9d8b4'][i % 3]);
  };
  tent(0, 14, 0);
  tent(-20, 4, -1.05);
  tent(20, 5, 1.05);

  // rugs, low tables and guests around the fire
  const rug = (x, z, turn) => {
    cloth.at(CAMP.x + x, y0, CAMP.z + z, turn);
    cloth.box(0, 0.03, 0, 3.4, 0.06, 2, '#e9d8b4').box(0, 0.05, 0, 3.1, 0.06, 1.7, '#8c1233');
    for (let k = 0; k < 5; k++) cloth.box(-1.2 + k * 0.6, 0.07, 0, 0.22, 0.04, 1.7, k % 2 ? '#e2b867' : '#4a1545');
  };
  for (let i = 0; i < 9; i++) {
    const a = 0.35 + (i / 8) * 2.45; // a half circle, open towards the camera
    const x = Math.cos(a) * 5.4;
    const z = Math.sin(a) * 5.4;
    rug(x, z, -a + Math.PI / 2);
    // everybody faces the fire
    cloth.at(CAMP.x + x, y0 + 0.08, CAMP.z + z, Math.atan2(-x, -z));
    if (i % 4 !== 2) cloth.person(i % 2 ? -0.5 : 0.4, 0, 0, SHIRTS[i % 6], '#3a2c2c', true);
    if (i % 3 === 0) cloth.person(-0.6, 0, -0.1, SHIRTS[(i + 2) % 6], '#2b3350', true);
  }
  wood.at();
  cloth.at();

  // the fire place
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    wood.ball(CAMP.x + Math.cos(a) * 1.25, y0 + 0.12, CAMP.z + Math.sin(a) * 1.25, 0.3, '#5c5148', 0.7);
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    wood.add(cord([CAMP.x + Math.cos(a) * 0.95, y0 + 0.08, CAMP.z + Math.sin(a) * 0.95], [CAMP.x - Math.cos(a) * 0.12, y0 + 0.95, CAMP.z - Math.sin(a) * 0.12], 0.11), '#3b241a');
  }

  // the gate: two palm trunks wrapped in lights
  for (const side of [-1, 1]) {
    const gx = CAMP.x + side * 11;
    const gz = CAMP.z - 15;
    const gy = groundY(gx, gz);
    wood.post(gx, gy, gz, 0.34, 6.4, '#7a5a3c', 0.26, 9);
    for (let i = 0; i < 36; i++) bulbs.push([gx + Math.cos(i * 0.9) * 0.36, gy + 0.5 + i * 0.16, gz + Math.sin(i * 0.9) * 0.36]);
  }
  const beamY = groundY(CAMP.x, CAMP.z - 15) + 5.9;
  wood.add(cord([CAMP.x - 12, beamY, CAMP.z - 15], [CAMP.x + 12, beamY, CAMP.z - 15], 0.17), '#7a5a3c');
  const string = (a, b, drop, n) => {
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      bulbs.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k) - Math.sin(k * Math.PI) * drop, lerp(a[2], b[2], k)]);
    }
  };
  for (const side of [-1, 1]) {
    string([CAMP.x + side * 11, beamY, CAMP.z - 15], [CAMP.x + side * 11, y0 + 3.4, CAMP.z + 12], 1.5, 30);
    string([CAMP.x + side * 11, y0 + 3.2, CAMP.z + 11.6], [CAMP.x, y0 + 3.4, CAMP.z + 11.6], 0.5, 16);
  }

  // a beach buggy, parked by the gate
  const bx = CAMP.x + 13.5;
  const bz = CAMP.z - 7;
  wood.at(bx, groundY(bx, bz), bz, 2.5);
  wood.box(0, 0.75, 0, 2.6, 0.35, 1.2, '#f28c1e').box(1.2, 0.95, 0, 0.8, 0.3, 1, '#f28c1e').box(-0.3, 1.05, 0, 0.9, 0.5, 1.1, '#23252d');
  for (const z of [-0.6, 0.6]) wood.tube([[-1.1, 0.9, z], [-0.8, 2, z], [0.4, 2, z], [1, 1, z]], 0.05, '#23252d', 14);
  for (const x of [-0.8, 0.4]) wood.add(cord([x, 2, -0.6], [x, 2, 0.6], 0.05), '#23252d');
  for (const x of [-1.05, 1.2]) for (const z of [-0.85, 0.85]) wood.add(new THREE.CylinderGeometry(0.5, 0.5, 0.42, 16).rotateX(Math.PI / 2).translate(x, 0.5, z), '#1b1c22');
  wood.at();

  const group = new THREE.Group();
  group.add(cloth.mesh(paint({ roughness: 1 })), wood.mesh(paint({ roughness: 0.9 })));
  return { group, bulbs, fire: new THREE.Vector3(CAMP.x, y0 + 0.25, CAMP.z) };
}

function cord(a, b, r = 0.025) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, from.distanceTo(to), 6, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  return g.translate(...from.add(to).multiplyScalar(0.5).toArray());
}

/** Lamps and fairy lights: soft dots that only shine when `uOn` is above 0. */
export function makeBulbs(points, color, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uOn: { value: 0 }, uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uScale: { value: 1 } },
    vertexShader: 'uniform float uSize, uScale; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = clamp(uSize * uScale / -p.z, 1.5, 60.); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uOn; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uColor * (smoothstep(1., 0., d) * .5 + smoothstep(.35, .1, d)) * uOn, 1.); }',
  });
  const dots = new THREE.Points(g, material);
  dots.frustumCulled = false;
  return { dots, uniforms: material.uniforms };
}
export const dayFade = (p) => clamp((p - 0.69) / 0.09);
