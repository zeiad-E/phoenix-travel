import * as THREE from 'three';
import { NOISE, SKY } from './glsl';

export function makeSky(light) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { ...light, uStars: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.);
        gl_Position.z = gl_Position.w * .99999;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uStars, uTime;
      ${NOISE}${SKY}
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        // thin high clouds, stretched along the horizon
        vec2 q = d.xz / (max(d.y, 0.) + .14) * vec2(.9, 1.9) + uTime * .004;
        float cloud = smoothstep(.5, .86, fbm(q)) * smoothstep(.015, .16, d.y);
        c = mix(c, mix(uHorizon, vec3(1.), .4), cloud * .5 * (1. - uStars));
        if (uStars > .01) {
          vec3 a = d * 150.;
          vec2 cell = vec2(atan(d.z, d.x) * 95., d.y * 130.);
          vec2 id = floor(cell), f = fract(cell) - .5;
          float h = hash(id);
          vec2 off = vec2(hash(id + 3.1), hash(id + 7.7)) * .6 - .3;
          float twinkle = .65 + .35 * sin(uTime * (1. + h * 3.) + h * 40.);
          float star = step(.9, h) * smoothstep(.05 + fract(h * 57.) * .13, .0, length((f - off) * vec2(sqrt(max(1. - d.y * d.y, .01)), 1.)));
          c += star * twinkle * uStars * smoothstep(.02, .3, d.y) * vec3(.95, .92, 1.) * (.4 + h * .7);
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, uniforms: material.uniforms };
}
