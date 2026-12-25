import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Repeatable "random" numbers, so the town and the beach look the same on every visit. */
export function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Collects many small painted shapes and turns them into one mesh (one draw call). A colour is a
 * CSS colour, or a function (x, y, z) → THREE.Color for stripes and patterns.
 */
export class Bag {
  parts = [];
  matrix = new THREE.Matrix4();

  /** Everything added next is placed here. */
  at(x = 0, y = 0, z = 0, turn = 0, size = 1) {
    this.matrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), new THREE.Vector3(size, size, size));
    return this;
  }

  add(geometry, color) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const { array, count } = g.attributes.position;
    const colors = new Float32Array(count * 3);
    const flat = typeof color === 'function' ? null : new THREE.Color(color);
    for (let i = 0; i < count; i++) (flat ?? color(array[i * 3], array[i * 3 + 1], array[i * 3 + 2])).toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.applyMatrix4(this.matrix);
    this.parts.push(g);
    return this;
  }

  box(x, y, z, w, h, d, color, turn = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (turn) g.rotateY(turn);
    return this.add(g.translate(x, y, z), color);
  }

  /** An upright cylinder standing on y. */
  post(x, y, z, r, h, color, top = r, sides = 8) {
    return this.add(new THREE.CylinderGeometry(top, r, h, sides, 1).translate(x, y + h / 2, z), color);
  }

  ball(x, y, z, r, color, sy = 1) {
    return this.add(new THREE.SphereGeometry(r, 12, 9).scale(1, sy, 1).translate(x, y, z), color);
  }

  tube(points, r, color, steps = points.length * 4, sides = 5) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(curve, steps, r, sides), color);
  }

  /** Skin over a row of rings; each ring is a list of [x, y, z] with the same length. */
  skin(rings, color, closed = false) {
    const n = rings[0].length;
    const index = [];
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < (closed ? n : n - 1); j++) {
        const a = i * n + j;
        const b = i * n + ((j + 1) % n);
        index.push(a, b, a + n, b, b + n, a + n);
      }
    }
    return this.add(fromPoints(rings.flat(), index), color);
  }

  /** Fills a flat ring. */
  lid(ring, color) {
    const middle = [0, 1, 2].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);
    const index = ring.flatMap((_, i) => [i, (i + 1) % ring.length, ring.length]);
    return this.add(fromPoints([...ring, middle], index), color);
  }

  /** A small person, facing +z: standing, or sitting on the ground with crossed legs. */
  person(x, y, z, shirt, legs = '#2b3350', sitting = false) {
    const skin = '#b98258';
    const hip = y + (sitting ? 0.14 : 0.82);
    for (const s of [-1, 1]) {
      if (sitting) this.tube([[x + s * 0.1, hip, z], [x + s * 0.42, hip + 0.08, z + 0.26], [x - s * 0.08, hip - 0.04, z + 0.44]], 0.085, legs, 8);
      else this.post(x + s * 0.09, y, z, 0.06, 0.84, legs, 0.085, 6);
      const hand = sitting ? [x + s * 0.34, hip + 0.16, z + 0.26] : [x + s * 0.3, hip + 0.02, z + 0.1];
      this.tube([[x + s * 0.2, hip + 0.54, z], [x + s * 0.31, hip + 0.28, z + 0.02], hand], 0.05, s > 0 ? shirt : skin, 6);
    }
    this.add(new THREE.CylinderGeometry(0.21, 0.15, 0.62, 9).scale(1, 1, 0.68).translate(x, hip + 0.3, z), shirt);
    this.post(x, hip + 0.58, z, 0.06, 0.12, skin, 0.06, 6).ball(x, hip + 0.8, z, 0.13, skin, 1.15);
    return this.add(new THREE.SphereGeometry(0.145, 10, 7, 0, Math.PI * 2, 0, 1.75).rotateX(-0.45).translate(x, hip + 0.83, z), '#2a1d18');
  }

  mesh(material, { cast = true, receive = true } = {}) {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), material);
    this.parts = [];
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }
}

const UP = new THREE.Vector3(0, 1, 0);

function fromPoints(points, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Matte or shiny paint that takes its colour from the shapes. */
export const paint = (options = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, ...options });
