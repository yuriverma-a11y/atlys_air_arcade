import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  NoiseEffect,
  VignetteEffect,
  SMAAEffect,
  BlendFunction,
} from 'postprocessing';
import { CITIES } from './cities/index.js';
import { createSky } from './world/sky.js';
import { createCity } from './world/city.js';
import { createGround } from './world/ground.js';
import { createClouds } from './world/clouds.js';
import { loadJet } from './world/jet.js';
import { createCourse } from './world/course.js';
import { createFlight, FLIGHT } from './world/flight.js';
import { createInput } from './world/input.js';
import { createChaseCam } from './world/chaseCam.js';
import { createAudio } from './world/audio.js';
import { SpeedLinesEffect } from './world/speedLines.js';
import { createHud } from './world/hud.js';
import { createScreens } from './world/screens.js';
import './world/hud.css';
import './world/screens.css';

/*
 * M3: six destinations. The flyable run (gates, combo, near-miss,
 * boost, speed juice, run loop, grades) over any of six poster cities,
 * each its own palette, ground, skyline and hero landmark. The course
 * spline is shared; the world is rebuilt on selection.
 */
const IS_TOUCH = window.matchMedia('(pointer: coarse)').matches;
let cityIndex = 0;
let p = CITIES[cityIndex];

const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 30000);

// the swappable world: everything but the jet, camera and post chain
let sky = null;
let clouds = null;
let course = null;
const worldGroup = new THREE.Group();
scene.add(worldGroup);

function disposeGroup(g) {
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose();
    }
  });
}

function buildWorld(config) {
  p = config;
  // tear down the previous world
  while (worldGroup.children.length) {
    const c = worldGroup.children.pop();
    disposeGroup(c);
    worldGroup.remove(c);
  }
  scene.fog = new THREE.Fog(new THREE.Color(p.haze), p.hazeNear, p.hazeFar);
  sky = createSky(p);
  worldGroup.add(sky.dome);
  const city = createCity(p);
  worldGroup.add(city.group);
  worldGroup.add(createGround(p, city.footprints));
  clouds = createClouds(p);
  worldGroup.add(clouds.group);
  course = createCourse(p, city.footprints);
  worldGroup.add(course.group);
}
buildWorld(CITIES[cityIndex]);

const input = createInput();
const chase = createChaseCam(camera);
const audio = createAudio();
const hud = createHud();
const screens = createScreens();

// browsers need a gesture to start audio
const unlockAudio = () => { audio.unlock(); window.removeEventListener('keydown', unlockAudio); window.removeEventListener('pointerdown', unlockAudio); };
window.addEventListener('keydown', unlockAudio);
window.addEventListener('pointerdown', unlockAudio);

/* ---------- post ---------- */
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
composer.addPass(new RenderPass(scene, camera));
const bloom = new BloomEffect({
  mipmapBlur: true, luminanceThreshold: 0.72, luminanceSmoothing: 0.3, intensity: 0.6, radius: 0.8,
});
const speedLines = new SpeedLinesEffect();
const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: true });
grain.blendMode.opacity.value = 0.13;
const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.42 });
composer.addPass(new EffectPass(camera, bloom, speedLines, vignette, grain));
composer.addPass(new EffectPass(camera, new SMAAEffect()));

/* ---------- game state ---------- */
const PLANE_R = 7;
const SHIELD_MAX = 3;
const INVULN = 1.6;
const PAR_TIME = 40; // seconds: under this flies an S on the longer run

const game = {
  state: 'loading', // loading -> menu -> flying -> result
  score: 0,
  chain: 0,
  bestCombo: 1,
  sinceEvent: 0,
  boost: 1,
  shield: SHIELD_MAX,
  invuln: 0,
  runTime: 0,
};
function multiplier() { return Math.min(8, 1 + Math.floor(game.chain / 2)); }
function addChain(n) {
  game.chain += n;
  game.sinceEvent = 0;
  game.bestCombo = Math.max(game.bestCombo, multiplier());
}
function award(base) { game.score += Math.round(base * multiplier()); }

let jet = null;
let flight = null;
let lastT = performance.now();

const bearing = THREE.MathUtils.radToDeg(
  Math.atan2(course.spawnTangent.x, -course.spawnTangent.z)
);

function resetRun() {
  course.reset();
  flight.state.pos.copy(course.spawn);
  flight.state.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -THREE.MathUtils.degToRad(bearing));
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(flight.state.quat);
  flight.state.vel.copy(fwd).multiplyScalar(FLIGHT.cruiseSpeed);
  flight.state.rate.set(0, 0, 0);
  game.score = 0;
  game.chain = 0;
  game.bestCombo = 1;
  game.sinceEvent = 0;
  game.boost = 1;
  game.shield = SHIELD_MAX;
  game.invuln = 0;
  game.runTime = 0;
  chase.snap();
  hud.setGates(0, course.total);
  hud.setShield(game.shield, SHIELD_MAX);
  hud.setScore(0);
  hud.setCombo(1);
}

function grade() {
  const allGates = course.passed >= course.total;
  if (allGates && game.runTime < PAR_TIME && game.shield === SHIELD_MAX) return 'S';
  if (course.passed >= course.total - 2 && game.shield >= 2) return 'A';
  return 'B';
}

function endRun(crashed, reason) {
  game.state = 'result';
  audio.setBoost(false);
  if (crashed) audio.over(); else audio.stamp();
  screens.showResult({
    crashed,
    reason: reason || 'Run ended',
    city: p.name,
    grade: crashed ? 'B' : grade(),
    time: game.runTime,
    gates: course.passed,
    total: course.total,
    score: game.score,
    bestCombo: game.bestCombo,
  }, () => {
    resetRun();
    game.state = 'flying';
  }, () => {
    game.state = 'menu';
    screens.showStart(takeOff);
  });
}

function takeOff() {
  audio.unlock();
  resetRun();
  game.state = 'flying';
}

/* A barrier or tower clip: AtlysProtect absorbs it, the combo resets,
 * the camera kicks, and the jet is nudged clear. Out of shield ends
 * the run. */
function takeHit(reason) {
  game.chain = 0;
  game.invuln = INVULN;
  game.shield -= 1;
  hud.setShield(Math.max(0, game.shield), SHIELD_MAX);
  chase.addKick(1.4);
  audio.hit();
  flight.state.pos.y += 6;
  flight.state.vel.y = Math.max(flight.state.vel.y, 16);
  if (game.shield <= 0) endRun(true, reason);
  else hud.toast(`${reason}. AtlysProtect held.`, '');
}

function selectCity(i) {
  if (i === cityIndex) return;
  cityIndex = i;
  buildWorld(CITIES[cityIndex]);
  // re-seat the jet on the freshly built course and warm a frame
  flight.state.pos.copy(course.spawn);
  flight.state.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -THREE.MathUtils.degToRad(bearing));
  jet.group.position.copy(flight.state.pos);
  jet.group.quaternion.copy(flight.state.quat);
  chase.snap();
  chase.update(1 / 60, flight, false, 0);
  hud.setGates(0, course.total);
}

loadJet().then((j) => {
  jet = j;
  scene.add(jet.group);
  flight = createFlight({ pos: course.spawn.clone(), bearing });
  jet.group.position.copy(flight.state.pos);
  jet.group.quaternion.copy(flight.state.quat);
  chase.update(1 / 60, flight, false, 0);
  for (let i = 0; i < 4; i++) composer.render(1 / 60);
  hud.setGates(0, course.total);
  hud.setShield(SHIELD_MAX, SHIELD_MAX);
  hud.bindSound(audio);
  if (IS_TOUCH) hud.enableTouchUi(input);
  game.state = 'menu';
  screens.setCities(CITIES.map((c) => c.name), selectCity);
  screens.showStart(takeOff);
  window.__m1Ready = true;
  window.__m2Ready = true;
  window.__m3Ready = true;
  window.__m4Ready = true;
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  composer.setSize(window.innerWidth, window.innerHeight);
});

/* ---------- adaptive quality ----------
 * Watch the frame rate and shed cost before dropping frames: first the
 * film grain, then the pixel ratio. Mobile starts one tier down. Only
 * ever steps down, so it settles instead of oscillating. */
let qualityTier = IS_TOUCH ? 1 : 0;
const MAX_PR = IS_TOUCH ? 1.25 : 2;
let qWindow = 0;
let qFrames = 0;
let qSlow = 0;
function applyTier() {
  grain.blendMode.opacity.value = qualityTier >= 1 ? 0 : 0.13;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityTier >= 2 ? 1 : MAX_PR));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
}
applyTier();
function adaptQuality(now) {
  qFrames++;
  if (qWindow === 0) { qWindow = now; return; }
  if (now - qWindow >= 1000) {
    const fps = (qFrames * 1000) / (now - qWindow);
    qWindow = now;
    qFrames = 0;
    if (fps < 45 && qualityTier < 2) {
      qSlow++;
      if (qSlow >= 2) { qualityTier++; qSlow = 0; applyTier(); console.info('[atlys-air] quality tier', qualityTier); }
    } else {
      qSlow = 0;
    }
    if (dbg) dbg.textContent = `fps ${Math.round(fps)}  tier ${qualityTier}  pr ${renderer.getPixelRatio().toFixed(2)}`;
  }
}

/* pause the sim and audio when the tab is hidden */
let hidden = false;
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden;
  if (hidden) audio.suspend();
  else { audio.resume(); lastT = performance.now(); }
});

/* live diagnostics: add ?debug to the URL */
let dbg = null;
if (location.search.includes('debug')) {
  dbg = document.createElement('div');
  dbg.style.cssText = 'position:fixed;bottom:8px;left:50%;transform:translateX(-50%);z-index:99;'
    + 'font:11px monospace;color:#9fe8c3;background:rgba(10,18,38,.8);padding:6px 12px;'
    + 'border-radius:8px;pointer-events:none';
  document.body.appendChild(dbg);
}

let lastBoost = false;

function tick() {
  requestAnimationFrame(tick);
  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 1 / 20);
  lastT = now;
  if (!flight || hidden) return; // still loading, or tab in background

  let wantBoost = false;
  let speedFrac = 0;

  if (game.state === 'flying') {
    input.update();
    // unlimited boost: hold it as long as you like, the meter never drains
    wantBoost = input.boost;
    game.boost = 1;
    if (wantBoost !== lastBoost) { audio.setBoost(wantBoost); lastBoost = wantBoost; }

    flight.step(dt, input, wantBoost, 0);
    const sp = flight.state.airspeed;
    speedFrac = THREE.MathUtils.clamp((sp - 100) / (215 - 100), 0, 1);
    audio.setEngine(speedFrac);
    game.runTime += dt;
    if (game.invuln > 0) game.invuln -= dt;

    // combo decay when nothing is happening (slow: hold the streak)
    game.sinceEvent += dt;
    if (game.sinceEvent > 4.5 && game.chain > 0) {
      game.chain = Math.max(0, game.chain - 1);
      game.sinceEvent = 3.4;
    }

    const gate = course.checkGates(flight.state.pos);
    if (gate) {
      addChain(gate.clean ? 3 : 2);
      award(gate.clean ? 220 : 120);
      audio.gate();
      hud.toast(gate.clean ? 'Clean gate' : 'Gate', 'good');
      hud.setGates(course.passed, course.total);
    }

    const near = course.checkNearMiss(flight.state.pos);
    if (near) {
      addChain(near);
      award(70 * near);
      audio.token();
      hud.toast('Near miss', 'near');
    }

    // barriers (the visa pain): dodge them for combo, hit them and
    // AtlysProtect takes the charge.
    const barrier = course.checkObstacles(flight.state.pos, PLANE_R);
    if (barrier === 'dodge') {
      addChain(2);
      award(90);
      audio.token();
      hud.toast('Dodged a rejection', 'near');
    } else if (barrier === 'hit' && game.invuln <= 0) {
      takeHit('Caught by a rejection');
    }

    // tower hit: same protection cost
    if (game.invuln <= 0 && course.collide(flight.state.pos, PLANE_R)) {
      takeHit('Clipped a tower');
    }

    // blink the jet while invulnerable
    jet.model.visible = game.invuln > 0 ? Math.sin(now / 45) > -0.3 : true;

    if (game.state === 'flying' && course.checkFinish(flight.state.pos)) {
      award(800); // finish bonus
      endRun(false);
    }

    hud.setScore(game.score);
    hud.setSpeed(sp * 3.6);
    hud.setBoost(game.boost);
    hud.setCombo(multiplier());
  }

  jet.group.position.copy(flight.state.pos);
  jet.group.quaternion.copy(flight.state.quat);

  course.update(dt, now / 1000, flight.state.pos);
  clouds.update(dt);
  chase.update(dt, flight, wantBoost, speedFrac);
  speedLines.strength = speedFrac * 0.55 + (wantBoost ? 0.2 : 0);
  if (IS_TOUCH) hud.updateJoystick(input.touchState);

  adaptQuality(now);
  composer.render(dt);
}
requestAnimationFrame(tick);

if (import.meta.env.DEV) {
  window.__flight = () => flight;
  Object.defineProperty(window, '__course', { get: () => course });
  window.__game = game;
  window.__input = input;
  window.__selectCity = selectCity;
}
