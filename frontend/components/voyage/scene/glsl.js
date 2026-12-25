/** Shader code shared by the sky, the sea and the land. */

export const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

/** The colour of the sky in a direction, without clouds and stars. The sea reflects this too. */
export const SKY = /* glsl */ `
uniform vec3 uTop, uMid, uHorizon, uSun, uSunColor;
vec3 skyColor(vec3 d) {
  float y = max(d.y, 0.);
  vec3 c = mix(uHorizon, uMid, smoothstep(0., .24, y));
  c = mix(c, uTop, smoothstep(.12, .7, y));
  float s = max(dot(d, uSun), 0.);
  return c + uSunColor * (pow(s, 6.) * .16 + pow(s, 60.) * .3);
}
`;

/** Where the beach starts for each x. The same line in JavaScript (shoreZ) and in the sea's shader. */
export const SHORE = /* glsl */ `
float shoreZ(float x) { return 190. + 13. * sin(x * .011 + 1.) + 5. * sin(x * .037); }
`;
export const shoreZ = (x) => 190 + 13 * Math.sin(x * 0.011 + 1) + 5 * Math.sin(x * 0.037);

/** The swell: direction x, direction z, wave number, speed, height. */
export const WAVES = [
  [0.86, 0.5, 0.165, 0.95, 0.3],
  [0.35, -0.94, 0.27, 1.25, 0.17],
  [-0.7, 0.71, 0.47, 1.7, 0.085],
  [0.98, -0.2, 0.83, 2.3, 0.045],
];

/** Height of the sea at a point, for things that float. */
export function waveHeight(x, z, t) {
  let h = 0;
  for (const [dx, dz, k, speed, amp] of WAVES) h += amp * Math.sin((dx * x + dz * z) * k + t * speed);
  return h;
}
