import * as THREE from 'three';
import { NOISE, SHORE, SKY, WAVES } from './glsl';

const f = (n) => n.toFixed(4);

/**
 * The sea. One fan of triangles sits under the camera and turns with it, dense close by and wide
 * open far away, so the whole horizon costs one draw. Waves, colour, foam and reflections are
 * worked out per pixel from the world position.
 */
export function makeSea(light, { phoenix, fine = true }) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...light,
      ...phoenix,
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color() },
      uShallow: { value: new THREE.Color() },
      uPower: { value: 1 },
      uGlow: { value: new THREE.Vector4() }, // light of the town on the water: colour, strength
      uBoats: { value: [new THREE.Vector4(), new THREE.Vector4()] }, // x, z, heading, size of the wake
      uCar: { value: new THREE.Vector4() }, // the water car: circle x, z, radius, angle now
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vPos;
      varying float vCrest;
      ${SHORE}
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.)).xyz;
        float d = distance(p.xz, cameraPosition.xz);
        float calm = smoothstep(-2., 60., shoreZ(p.x) - p.z) * (1. - smoothstep(180., 900., d));
        float h = 0.;
        ${WAVES.map(([x, z, k, s, a]) => `h += ${f(a)} * sin(dot(vec2(${f(x)}, ${f(z)}), p.xz) * ${f(k)} + uTime * ${f(s)});`).join('\n        ')}
        p.y = h * calm;
        vCrest = h * calm;
        vPos = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uPower;
      uniform vec3 uDeep, uShallow;
      uniform vec4 uGlow, uBoats[2], uCar;
      uniform sampler2D uBird;
      uniform vec4 uBirdAt; // x, y, z, size
      uniform float uBirdForm, uBirdSide;
      varying vec3 vPos;
      varying float vCrest;
      ${NOISE}${SKY}${SHORE}

      float ripple(vec2 p) {
        float t = uTime;
        return noise(p * .55 + vec2(t * .35, t * .2)) * .6 + noise(p * 1.4 - vec2(t * .5, -t * .4)) * .28
          ${fine ? '+ noise(p * 3.7 + vec2(t * .9, -t * .7)) * .11' : ''};
      }

      void main() {
        vec3 toEye = cameraPosition - vPos;
        float dist = length(toEye);
        vec3 v = toEye / dist;

        // the slope of the swell, plus small ripples that fade with distance
        vec2 g = vec2(0.);
        ${WAVES.map(([x, z, k, s, a]) => `g += vec2(${f(x)}, ${f(z)}) * ${f(k * a)} * cos(dot(vec2(${f(x)}, ${f(z)}), vPos.xz) * ${f(k)} + uTime * ${f(s)});`).join('\n        ')}
        float near = exp(-dist / 150.);
        float e = .12 + dist * .004;
        float r0 = ripple(vPos.xz);
        g += vec2(ripple(vPos.xz + vec2(e, 0.)) - r0, ripple(vPos.xz + vec2(0., e)) - r0) / e * (.1 + .3 * near);
        vec3 n = normalize(vec3(-g.x, 1., -g.y));

        // depth: clear over the sand, turquoise, then deep blue, with dark patches of seagrass
        float out_ = shoreZ(vPos.x) - vPos.z;
        float depth = clamp(out_ * .05, 0., 26.);
        vec3 water = mix(uShallow, uDeep, 1. - exp(-depth * .17));
        float grass = smoothstep(.52, .7, fbm(vPos.xz * .021 + 3.)) * smoothstep(1.5, 5., depth);
        water = mix(water, uDeep * .8, grass * .5 * (1. - smoothstep(120., 500., dist)));
        water = mix(water, mix(vec3(.82, .72, .52), uShallow, .45) * (.25 + .28 * uPower), exp(-depth * 1.7) * .8);
        water *= .62 + .16 * uPower;
        water += uShallow * max(vCrest + .12, 0.) * .32 * uPower * near;

        // what the surface mirrors: the sky, and the phoenix when it stands over the horizon
        vec3 r = reflect(-v, n);
        r.y = abs(r.y) + .01;
        vec3 mirror = skyColor(normalize(r));
        if (uBirdForm > .01) {
          float k = (uBirdAt.z - vPos.z) / r.z;
          vec2 uv = (vPos.xy + r.xy * k - uBirdAt.xy) / uBirdAt.w * vec2(uBirdSide, 1.) + .5;
          if (k > 0. && uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
            vec4 bird = texture2D(uBird, uv);
            mirror = mix(mirror, bird.rgb * 1.15, bird.a * uBirdForm * .85);
          }
        }
        float fresnel = .03 + .97 * pow(1. - max(dot(n, v), 0.), 4.2);
        fresnel = min(fresnel, .82);
        vec3 c = mix(water, mirror, fresnel);

        // sun on the water
        float s = max(dot(normalize(r), uSun), 0.);
        c += uSunColor * (pow(s, 420.) * 3.2 + pow(s, 60.) * .22) * min(uPower * .5, 1.5);
        c += uGlow.rgb * uGlow.w * smoothstep(60., 0., out_) * (.2 + r0 * .5);

        // foam: waves breaking on the beach, and what the boats leave behind
        float lace = fbm(vPos.xz * 1.1 + vec2(uTime * .12, -uTime * .08));
        float roll = out_ + sin(uTime * .55 + vPos.x * .05) * 1.8 + (lace - .5) * 5.;
        float foam = smoothstep(3.4, .4, abs(roll - 1.2)) * .9;
        foam += smoothstep(1.3, .1, abs(roll - 9.)) * .45 * smoothstep(.42, .6, lace);
        foam += smoothstep(.5, .74, lace) * smoothstep(.3, .62, vCrest) * .25 * near;
        for (int i = 0; i < 2; i++) {
          vec4 b = uBoats[i];
          vec2 q = vPos.xz - b.xy;
          vec2 dir = vec2(cos(b.z), sin(b.z));
          float a = -dot(q, dir) / b.w, l = abs(dot(q, vec2(-dir.y, dir.x))) / b.w;
          float arm = smoothstep(.07 + a * .012, 0., abs(l - .13 - (a + .42) * .3)) * smoothstep(-.46, -.24, a) * exp(-max(a, 0.) * .55);
          float core = smoothstep(.17 + a * .03, .02, l) * smoothstep(.36, .5, a) * exp(-(a - .4) * .5);
          float hull = smoothstep(.165, .12, l) * smoothstep(-.52, -.38, a) * smoothstep(.56, .46, a);
          foam += (arm * 1.1 + core * 1.25 + hull * .8) * smoothstep(.25, .62, lace + .12);
        }
        vec2 q = vPos.xz - uCar.xy;
        float behind = mod(uCar.w - atan(q.y, q.x), 6.2832);
        foam += smoothstep(1. + behind * .7, .1, abs(length(q) - uCar.z)) * exp(-behind * .75) * 1.5 * smoothstep(.2, .6, lace + .15);
        c = mix(c, (vec3(.55) + uSunColor * .4) * (.22 + .27 * uPower), clamp(foam, 0., 1.) * .92);

        // the far sea melts into the horizon
        c = mix(c, uHorizon, smoothstep(250., 1900., dist) * .72);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  const mesh = new THREE.Mesh(fan(fine ? 170 : 120, fine ? 150 : 100), material);
  mesh.frustumCulled = false;
  return {
    mesh,
    uniforms: material.uniforms,
    /** Keeps the fan under the camera, opening the way it looks. */
    follow(camera, forward) {
      mesh.position.set(camera.position.x, 0, camera.position.z);
      mesh.rotation.y = Math.atan2(-forward.z, forward.x);
      mesh.updateMatrixWorld();
    },
  };
}

/** A flat fan, 170° wide around +x: rings get wider with distance. */
function fan(rings, spokes) {
  const position = new Float32Array((rings + 1) * (spokes + 1) * 3);
  const index = [];
  let o = 0;
  for (let i = 0; i <= rings; i++) {
    const r = i === 0 ? 0 : 0.8 * Math.pow(3600 / 0.8, i / rings);
    for (let j = 0; j <= spokes; j++) {
      const a = (j / spokes - 0.5) * 2.97;
      position[o++] = Math.cos(a) * r - 1.5;
      position[o++] = 0;
      position[o++] = Math.sin(a) * r;
      if (i < rings && j < spokes) {
        const k = i * (spokes + 1) + j;
        index.push(k, k + 1, k + spokes + 1, k + 1, k + spokes + 2, k + spokes + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}
