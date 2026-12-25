import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '@/lib/motion';
import { makeParasail, makeSpeedboat, makeWaterCar, makeYacht } from './boats';
import { tallTrack, wideTrack } from './camera';
import { dayAt } from './day';
import { waveHeight } from './glsl';
import { dayFade, makeApartments, makeBeach, makeBulbs, makeCamp, makeGround, makeTown } from './land';
import { makeFire, makePhoenix } from './phoenix';
import { makeSea } from './sea';
import { makeSky } from './sky';

const DAWN = { at: [22, 72, -300, 116], from: [22, 6, -300, 150] };
const NIGHT = { at: [4, 61, 640, 66] };
const RISE = 2.8; // seconds the phoenix needs to come up out of the sea

/** Lets the page answer a tap or a scroll between two heavy steps. */
const breathe = () => new Promise((done) => setTimeout(done));

/**
 * Builds the whole day on a canvas. `render(p, time)` draws the moment `p` (0 sunrise … 1 night).
 * `fine` is false on phones: fewer triangles, sparks and shadow pixels.
 */
export async function createVoyage(canvas, { fine, rtl }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const texture = await new THREE.TextureLoader().loadAsync('/brand/phoenix.webp');
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  await breathe();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 4000);

  // the sky's colours, shared by every shader that needs them
  const light = Object.fromEntries(['uTop', 'uMid', 'uHorizon', 'uSunColor'].map((name) => [name, { value: new THREE.Color() }]));
  light.uSun = { value: new THREE.Vector3() };
  const setSky = (day) => {
    light.uTop.value.copy(day.top);
    light.uMid.value.copy(day.mid);
    light.uHorizon.value.copy(day.horizon);
    light.uSunColor.value.copy(day.sunColor);
    light.uSun.value.copy(day.sun);
  };

  const sky = makeSky(light);
  const phoenix = makePhoenix(texture, fine ? 9000 : 5000);
  const { uBird, uBirdAt, uBirdForm, uBirdSide } = phoenix.uniforms;
  const sea = makeSea(light, { phoenix: { uBird, uBirdAt, uBirdForm, uBirdSide }, fine });
  scene.add(sky.mesh, sea.mesh, phoenix.group);
  await breathe();

  // what shiny things mirror: the morning sky, dimmed by the hour
  setSky(dayAt(0.2));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const mirror = new THREE.Scene();
  mirror.add(new THREE.Mesh(sky.mesh.geometry, sky.mesh.material));
  scene.environment = pmrem.fromScene(mirror).texture;
  pmrem.dispose();
  await breathe();

  const yacht = makeYacht(texture);
  await breathe();
  const speedboat = makeSpeedboat();
  const parasail = makeParasail();
  await breathe();
  const car = makeWaterCar();
  car.scale.setScalar(1.5);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 5), new THREE.MeshBasicMaterial({ color: '#f1ede4' }));
  scene.add(yacht, speedboat, parasail, car, rope);

  await breathe();
  const ground = makeGround(fine);
  await breathe();
  const town = makeTown(fine ? 260 : 170);
  const houses = makeApartments();
  await breathe();
  const beach = makeBeach();
  await breathe();
  const lamps = makeBulbs(beach.lamps, '#ffb45e', 2.6);
  const camp = makeCamp();
  const fairy = makeBulbs(camp.bulbs, '#ffc774', 0.42);
  const fire = makeFire(camp.fire);
  const coast = new THREE.Group();
  coast.add(ground, town.mesh, houses.group, beach.group, lamps.dots);
  const desert = new THREE.Group();
  desert.add(camp.group, fairy.dots, fire.group);
  scene.add(coast, desert);
  const glow = new THREE.PointLight('#ff7424', 0, 60, 1.4);
  glow.position.copy(camp.fire).y += 2.6;
  scene.add(glow);

  const sun = new THREE.DirectionalLight('#ffffff', 1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(fine ? 2048 : 1024);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.08;
  Object.assign(sun.shadow.camera, { near: 1, far: 260 });
  const fill = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
  scene.add(sun, sun.target, fill);
  scene.fog = new THREE.Fog('#ffffff', 90, 1100);

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const frame = new Array(7);
  const pull = new THREE.Vector3();
  let size = { w: 1, h: 1, tall: false };

  function resize(w, h, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    size = { w, h, tall: w / h < 0.85 };
    camera.aspect = w / h;
    camera.fov = size.tall ? 46 : 40;
    const scale = (h * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    for (const u of [phoenix.uniforms.uScale, lamps.uniforms.uScale, fairy.uniforms.uScale, fire.scale]) u.value = scale;
  }

  function placeCamera(p, time, pointer) {
    (size.tall ? tallTrack : wideTrack)(p, frame);
    eye.set(frame[0], frame[1], frame[2]);
    look.set(frame[3], frame[4], frame[5]);
    eye.y += Math.sin(time * 0.6) * 0.12;
    const far = eye.distanceTo(look);
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.translateX(pointer.x * far * 0.022);
    camera.translateY(-pointer.y * far * 0.012);
    camera.lookAt(look);
    const x = (rtl ? 1 : -1) * frame[6] * size.w;
    const y = size.tall ? size.h * 0.17 : 0;
    camera.setViewOffset(size.w, size.h, x, y, size.w, size.h);
    camera.updateMatrixWorld();
    camera.getWorldDirection(forward);
  }

  function floatOn(object, x, z, length, time, turn = 0) {
    const h = length / 2.4;
    const c = Math.cos(turn);
    const s = -Math.sin(turn);
    const bow = waveHeight(x + c * h, z + s * h, time);
    const stern = waveHeight(x - c * h, z - s * h, time);
    const left = waveHeight(x - s * 2, z + c * 2, time);
    const right = waveHeight(x + s * 2, z - c * 2, time);
    object.position.set(x, ((bow + stern) / 2) * 0.7, z);
    object.rotation.set((left - right) * -0.12, turn, Math.atan2(bow - stern, h * 2) * 0.8, 'YZX');
  }

  function moveThings(p, time) {
    const boats = p < 0.62;
    for (const thing of [speedboat, parasail, car, rope]) thing.visible = boats && p > 0.07;
    yacht.visible = p < 0.7;
    if (yacht.visible) {
      const x = lerp(-5, 0, smoothstep(0, 0.2, p));
      floatOn(yacht, x, 0, 26, time);
      sea.uniforms.uBoats.value[0].set(x, 0, 0, 26);
    }
    if (!boats) return;

    const sway = Math.sin(time * 0.23) * 5;
    floatOn(speedboat, -4 + sway, 62, 8, time, Math.PI);
    speedboat.rotation.z += 0.05;
    sea.uniforms.uBoats.value[1].set(-4 + sway, 62, Math.PI, 8.6);
    parasail.position.set(40 + sway * 0.9, 25 + Math.sin(time * 0.5) * 0.9, 62 + Math.sin(time * 0.31) * 2);
    parasail.rotation.set(Math.sin(time * 0.7) * 0.05, -0.2, 0.12 + Math.sin(time * 0.43) * 0.04, 'YXZ');
    // the rope, from the back of the boat to the riders
    const from = new THREE.Vector3(-1.4 + sway, 2.2, 62);
    pull.set(parasail.position.x, parasail.position.y + 1.9, parasail.position.z).sub(from);
    rope.scale.y = pull.length();
    rope.position.copy(from).addScaledVector(pull, 0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pull.normalize());

    const a = (time * 0.5) % (Math.PI * 2);
    const cx = 42 + Math.cos(a) * 14;
    const cz = 95 + Math.sin(a) * 14;
    car.position.set(cx, waveHeight(cx, cz, time) * 0.7 - 0.12, cz);
    car.rotation.set(-0.1, Math.atan2(-Math.cos(a), -Math.sin(a)), 0.06, 'YZX');
    sea.uniforms.uCar.value.set(42, 95, 14, a);
  }

  function movePhoenix(p, risen) {
    const u = phoenix.uniforms;
    const night = p > 0.5;
    if (night) {
      u.uBirdAt.value.set(...NIGHT.at);
      u.uFrom.value.set(camp.fire.x, camp.fire.y + 1, camp.fire.z, 2.2);
      u.uBirdForm.value = smoothstep(0.875, 0.955, p);
    } else {
      const up = 1 - Math.pow(1 - clamp(risen / RISE), 3);
      u.uBirdAt.value.set(...DAWN.at);
      u.uBirdAt.value.y = lerp(-52, DAWN.at[1], up);
      u.uFrom.value.set(...DAWN.from);
      u.uBirdForm.value = Math.min(clamp(risen / RISE + 0.25), 1 - smoothstep(0.1, 0.19, p));
    }
    u.uBirdSide.value = night ? -1 : 1;
    u.uNight.value = night ? 1 : 0;
    phoenix.group.visible = u.uBirdForm.value > 0.001;
  }

  /** `risen`: seconds since the first picture; `pointer`: -1…1 on both axes. */
  function render(p, time, risen, pointer) {
    const day = dayAt(p);
    const dark = dayFade(p);
    setSky(day);
    placeCamera(p, time, pointer);
    moveThings(p, time);
    movePhoenix(p, risen);

    sky.uniforms.uStars.value = day.stars;
    sky.uniforms.uTime.value = phoenix.uniforms.uTime.value = fire.time.value = time;
    sea.uniforms.uTime.value = time;
    sea.uniforms.uDeep.value.copy(day.deep);
    sea.uniforms.uShallow.value.copy(day.shallow);
    sea.uniforms.uPower.value = day.power;
    sea.uniforms.uGlow.value.set(1, 0.6, 0.28, dark * 0.5);
    sea.mesh.visible = p < 0.8;
    if (sea.mesh.visible) sea.follow(camera, forward);

    coast.visible = p > 0.26;
    beach.group.visible = houses.group.visible = p < 0.78;
    town.mesh.visible = p < 0.79;
    desert.visible = p > 0.66;
    town.night.value = dark;
    houses.night.emissiveIntensity = dark * 1.1;
    lamps.uniforms.uOn.value = dark;
    fairy.uniforms.uOn.value = dark * 1.2;
    const flicker = 1 + Math.sin(time * 11) * 0.06 + Math.sin(time * 17.3) * 0.05 + Math.sin(time * 4.1) * 0.05;
    glow.intensity = dark * 130 * flicker;
    fire.flame.rotation.y = Math.atan2(camera.position.x - camp.fire.x, camera.position.z - camp.fire.z);

    // the sun and its shadows follow what the camera looks at
    const focus = sun.target.position.copy(look);
    if (p > 0.32 && p < 0.52) focus.set(48, 12, 72);
    focus.y = Math.min(focus.y, 14);
    sun.position.copy(day.sun).multiplyScalar(120).add(focus);
    sun.color.copy(day.sunColor);
    sun.intensity = day.power;
    const reach = p < 0.3 ? 20 : p < 0.52 ? 46 : 38;
    const box = sun.shadow.camera;
    if (box.right !== reach) {
      Object.assign(box, { left: -reach, right: reach, top: reach, bottom: -reach });
      box.updateProjectionMatrix();
    }
    fill.color.copy(day.mid).lerp(day.horizon, 0.4);
    fill.groundColor.copy(day.horizon).lerp(day.shallow, p < 0.5 ? 0.5 : 0).multiplyScalar(0.6);
    fill.intensity = day.ambient;
    scene.environmentIntensity = day.ambient * 0.42;
    scene.fog.color.copy(day.horizon);
    scene.fog.near = lerp(90, 24, dark);
    scene.fog.far = lerp(1100, 230, dark);

    renderer.render(scene, camera);
  }

  /** Prepares every shader before the first picture, off the main thread where the browser can. */
  async function warm() {
    placeCamera(0, 0, { x: 0, y: 0 });
    const hidden = [];
    scene.traverse((o) => {
      if (!o.visible) hidden.push(o);
      o.visible = true;
    });
    await renderer.compileAsync(scene, camera);
    // one drawing with everything in it, while the canvas is still invisible, so that no shape has to
    // be sent to the graphics chip in the middle of a scroll
    renderer.render(scene, camera);
    for (const o of hidden) o.visible = false;
  }

  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    texture.dispose();
    scene.environment.dispose();
    sun.shadow.dispose();
    renderer.dispose();
  }

  return { resize, render, warm, dispose };
}
