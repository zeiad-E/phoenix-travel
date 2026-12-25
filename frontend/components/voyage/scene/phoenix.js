import * as THREE from 'three';
import { seeded } from './kit';

/** Reads the logo's bird from its picture: one spark for each sampled spot, in that spot's colour. */
function sample(image, count) {
  const N = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, N, N);
  const { data } = ctx.getImageData(0, 0, N, N);
  const spots = [];
  for (let i = 0; i < N * N; i++) if (data[i * 4 + 3] > 150) spots.push(i);

  const random = seeded(97);
  const place = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const spot = spots[Math.floor(random() * spots.length)];
    place[i * 3] = ((spot % N) + random()) / N - 0.5;
    place[i * 3 + 1] = 0.5 - (Math.floor(spot / N) + random()) / N;
    c.setRGB(data[spot * 4] / 255, data[spot * 4 + 1] / 255, data[spot * 4 + 2] / 255, THREE.SRGBColorSpace).toArray(color, i * 3);
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = random();
  }
  return { place, color, seed };
}

/**
 * The phoenix: sparks that fly together into the logo's bird. `uForm` 0 = loose sparks, 1 = the bird,
 * and then the sharp picture fades in over the sparks.
 */
export function makePhoenix(texture, count) {
  const { place, color, seed } = sample(texture.image, count);
  const uniforms = {
    uBird: { value: texture },
    uBirdAt: { value: new THREE.Vector4(0, 58, -300, 100) },
    uBirdForm: { value: 0 },
    uBirdSide: { value: 1 }, // 1 when the camera looks north, -1 when it looks south
    uFrom: { value: new THREE.Vector4() }, // where the sparks come from: x, y, z, how far they spread
    uTime: { value: 0 },
    uScale: { value: 1 },
    uNight: { value: 0 },
  };

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(place, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const sparks = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec3 color;
        attribute vec4 seed;
        uniform vec4 uBirdAt, uFrom;
        uniform float uBirdForm, uBirdSide, uTime, uScale, uNight;
        varying vec4 vColor;
        void main() {
          // the tail arrives first, the wing tips last
          float late = clamp(length(position.xy + vec2(0., .3)) * .75, 0., .6) * .6 + seed.x * .18;
          float k = smoothstep(late, late + .46, uBirdForm);
          float beat = sin(uTime * 1.5 - abs(position.x) * 5.) * abs(position.x) * .05;
          vec3 bird = uBirdAt.xyz + vec3(position.x * uBirdSide, position.y + beat * k, 0.) * uBirdAt.w;
          vec3 loose = uFrom.xyz + (seed.yzw - vec3(.5, .15, .5)) * vec3(1., .8, 1.) * uFrom.w;
          float turn = seed.y * 6.283 + uTime * (.4 + seed.z * .5) + k * 5.;
          float wide = (1. - k) * k * uBirdAt.w * .9 + (1. - k) * uFrom.w * .06;
          vec3 p = mix(loose, bird, k * k * (3. - 2. * k)) + vec3(cos(turn), sin(turn * .7) * .6, sin(turn)) * wide * (.3 + seed.w);
          vec4 mv = viewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uBirdAt.w * (.0085 + seed.w * .009) * mix(.8, 1.1, k) * uScale / -mv.z, 1.2, 22.);
          float show = smoothstep(.0, .12, uBirdForm - seed.x * .16) * (1. - smoothstep(.93, 1., uBirdForm));
          float hot = 1. - k;
          vColor = vec4(mix(color, vec3(1., .55, .16), hot * .8) * (1. + hot * 1.4 + uNight * .25), show);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vColor;
        void main() {
          float d = length(gl_PointCoord - .5) * 2.;
          float a = smoothstep(1., .45, d) * vColor.a;
          gl_FragColor = vec4(vColor.rgb, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor *= a;
        }`,
    }),
  );
  sparks.frustumCulled = false;
  sparks.renderOrder = 3;

  // the picture itself, and a soft glow around it
  const picture = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1, 24, 1),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform vec4 uBirdAt;
        uniform float uBirdSide, uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          float beat = sin(uTime * 1.5 - abs(position.x) * 5.) * abs(position.x) * .05;
          vec3 p = uBirdAt.xyz + vec3(position.x * uBirdSide, position.y + beat, 0.) * uBirdAt.w;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uBird;
        uniform float uBirdForm, uTime, uNight;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(uBird, vUv);
          float glint = smoothstep(.12, 0., abs(fract(uTime * .09) * 3. - 1. - (vUv.x + vUv.y) * .5));
          gl_FragColor = vec4(c.rgb * (1.04 + uNight * .3 + glint * .28), c.a * smoothstep(.8, .95, uBirdForm));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  picture.frustumCulled = false;
  picture.renderOrder = 4;

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform vec4 uBirdAt;
        varying vec2 vUv;
        void main() { vUv = position.xy * 2.; gl_Position = projectionMatrix * viewMatrix * vec4(uBirdAt.xyz + vec3(position.xy * uBirdAt.w * 2.6, 0.), 1.); }`,
      fragmentShader: /* glsl */ `
        uniform float uBirdForm, uNight;
        varying vec2 vUv;
        void main() {
          float d = max(1. - length(vUv), 0.);
          gl_FragColor = vec4(vec3(1., .5, .2) * d * d * d * uBirdForm * mix(.42, .5, uNight), 1.);
        }`,
    }),
  );
  glow.frustumCulled = false;
  glow.renderOrder = 2;

  const group = new THREE.Group();
  group.add(glow, sparks, picture);
  return { group, uniforms };
}

/** The camp fire: a flame that always faces the camera, and embers that float up from it. */
export function makeFire(at) {
  const time = { value: 0 };
  const scale = { value: 1 };
  const flame = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 4.6).translate(0, 2.2, 0),
    new THREE.ShaderMaterial({
      uniforms: { uTime: time },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec2 vUv;
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
        void main() {
          vec2 q = vec2((vUv.x - .5) * 2., vUv.y);
          float n = noise(vec2(q.x * 2.6, q.y * 2.6 - uTime * 2.6)) * .65 + noise(vec2(q.x * 6., q.y * 5. - uTime * 4.4)) * .35;
          q.x += (n - .5) * .75 * q.y;
          float body = 1. - abs(q.x) / (.62 * pow(1. - q.y, .75) * smoothstep(-.12, .2, q.y) + .001);
          float f = smoothstep(0., .75, body) * smoothstep(1., .35, q.y + (n - .5) * .7);
          vec3 c = mix(vec3(.75, .1, .03), vec3(1., .42, .06), smoothstep(.1, .55, f));
          c = mix(c, vec3(1., .88, .5), smoothstep(.55, 1., f * (1.25 - q.y)));
          gl_FragColor = vec4(c * f * 1.25, 1.);
        }`,
    }),
  );
  flame.position.copy(at);
  flame.renderOrder = 2;

  const random = seeded(5);
  const n = 90;
  const seeds = new Float32Array(n * 3).map(() => random());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const embers = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: time, uScale: scale },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime, uScale; varying float vLife;
        void main() {
          float k = fract(position.x + uTime * (.09 + position.y * .1));
          float a = position.z * 6.283 + uTime * .6 + k * 4.;
          vec3 p = vec3(cos(a) * (.25 + k * 1.9), .6 + k * (7. + position.y * 7.), sin(a) * (.25 + k * 1.9));
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((.05 + position.y * .06) * uScale / -mv.z, 1., 9.);
          vLife = smoothstep(0., .08, k) * (1. - k);
        }`,
      fragmentShader: 'varying float vLife; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .5, .14) * smoothstep(1., .1, d) * vLife * 1.4, 1.); }',
    }),
  );
  embers.position.copy(at);
  embers.frustumCulled = false;
  const group = new THREE.Group();
  group.add(flame, embers);
  return { group, flame, time, scale };
}
