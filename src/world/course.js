import * as THREE from 'three';
import { createObstacles } from './obstacles.js';

/*
 * The course: a designed run, not random spawns. A spline of waypoints
 * threads down the avenue, weaving left and right and rising and
 * dipping so the player banks and pitches. On it:
 *
 *   gates       orange checkpoint rings to fly through (the racing line)
 *   obstacles   red rejection stamps to dodge
 *
 * Plus near-miss detection: skimming close to a tower without hitting
 * it feeds the combo. The course owns its geometry and all the
 * pass/dodge/near-miss tests against the plane.
 */
const GATE_R = 42; // generous: line it up and you fly through

// hand placed waypoints (x lateral, y altitude, z along the avenue).
// The route starts near the spawn and runs toward and past the Burj,
// weaving through the canyon and cresting near the landmark.
const WAYPOINTS = [
  [0, 130, -120],
  [-26, 128, -380],
  [30, 138, -640],
  [-18, 146, -900],
  [28, 150, -1160],
  [-30, 144, -1420],
  [14, 136, -1680],
  [-22, 132, -1940],
  [18, 138, -2200],
  [-24, 146, -2460],
  [26, 150, -2720],
  [-20, 140, -2980],
  [22, 138, -3240],
  [-16, 144, -3500],
  [0, 142, -3760],
];

export function createCourse(p, footprints) {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(
    WAYPOINTS.map((w) => new THREE.Vector3(...w))
  );

  /* ---------- gates ---------- */
  const gates = [];
  // ring color pushed past 1.0 so it blooms in the post chain
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.ring).multiplyScalar(1.7) });
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.ringGlow).multiplyScalar(2.0), transparent: true, opacity: 0.85 });
  const doneMat = new THREE.MeshBasicMaterial({ color: '#3a557f', transparent: true, opacity: 0.5 });
  const ringGeo = new THREE.TorusGeometry(GATE_R, 2.2, 10, 40);
  const glowGeo = new THREE.TorusGeometry(GATE_R - 3.2, 0.7, 8, 40);

  const GATE_COUNT = 14;
  for (let i = 1; i <= GATE_COUNT; i++) {
    const t = i / (GATE_COUNT + 1);
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const g = new THREE.Group();
    const ring = new THREE.Mesh(ringGeo, ringMat);
    const glow = new THREE.Mesh(glowGeo, glowMat);
    g.add(ring, glow);
    g.position.copy(center);
    // face the ring along the path so you fly through its mouth
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent.clone().normalize());
    group.add(g);
    gates.push({
      group: g,
      ring,
      glow,
      pos: center.clone(),
      normal: tangent.clone().normalize(),
      passed: false,
    });
  }

  /* ---------- obstacles (the visa pain to dodge) ---------- */
  const obstacles = createObstacles(curve);
  group.add(obstacles.group);

  /* ---------- finish line ---------- */
  const finishT = 0.985;
  const finishPos = curve.getPointAt(finishT);
  const finishNormal = curve.getTangentAt(finishT).normalize();
  const finish = new THREE.Group();
  finish.position.copy(finishPos);
  finish.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), finishNormal);
  const postMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.ring).multiplyScalar(1.5) });
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(5, 150, 5), postMat);
    post.position.set(sx * 60, 40, 0);
    finish.add(post);
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(125, 22, 4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(p.ringGlow).multiplyScalar(1.4) })
  );
  banner.position.set(0, 124, 0);
  finish.add(banner);
  group.add(finish);
  let finished = false;

  /* ---------- queries ---------- */
  const _rel = new THREE.Vector3();
  let lastPos = null;

  /* Gates: detect the frame the plane crosses the ring plane within
   * the ring radius. Uses the segment from last frame to this one so a
   * fast plane never tunnels through. */
  function checkGates(planePos) {
    let hit = null;
    for (const g of gates) {
      if (g.passed) continue;
      const prevSide = lastPos ? _rel.copy(lastPos).sub(g.pos).dot(g.normal) : -1;
      const side = _rel.copy(planePos).sub(g.pos).dot(g.normal);
      if (prevSide < 0 && side >= 0) {
        // crossed the plane this frame: inside the ring mouth?
        const lateral = _rel.copy(planePos).sub(g.pos);
        lateral.addScaledVector(g.normal, -lateral.dot(g.normal));
        if (lateral.length() < GATE_R + 12) {
          g.passed = true;
          g.ring.material = doneMat;
          g.glow.visible = false;
          hit = { clean: lateral.length() < GATE_R * 0.7 };
        }
      }
    }
    return hit;
  }

  /* Near-miss: the plane is close to a tower's bounding box but not
   * inside it. Returns true once per tower per approach. */
  const nearState = new Map(); // footprint index -> was near
  function checkNearMiss(planePos) {
    let near = 0;
    for (let i = 0; i < footprints.length; i++) {
      const f = footprints[i];
      if (planePos.y > f.h + 12) { nearState.set(i, false); continue; }
      const dx = Math.abs(planePos.x - f.x) - f.w / 2;
      const dz = Math.abs(planePos.z - f.z) - f.d / 2;
      const d = Math.max(dx, dz); // outside distance to the box in plan
      const wasNear = nearState.get(i) || false;
      if (d > 3 && d < 34) {
        if (!wasNear) { near++; nearState.set(i, true); }
      } else if (d > 44 || d < 0) {
        nearState.set(i, false);
      }
    }
    return near;
  }

  function checkFinish(planePos) {
    if (finished || !lastPos) return false;
    const prev = _rel.copy(lastPos).sub(finishPos).dot(finishNormal);
    const side = _rel.copy(planePos).sub(finishPos).dot(finishNormal);
    if (prev < 0 && side >= 0) { finished = true; return true; }
    return false;
  }

  function reset() {
    for (const g of gates) {
      g.passed = false;
      g.ring.material = ringMat;
      g.glow.visible = true;
    }
    nearState.clear();
    obstacles.reset();
    lastPos = null;
    finished = false;
  }

  /* Returns 'hit' (clipped a barrier), 'dodge' (threaded it), or null. */
  function checkObstacles(planePos, radius) {
    return obstacles.check(planePos, radius);
  }

  function collide(planePos, radius) {
    for (const f of footprints) {
      if (planePos.y > f.h) continue;
      if (
        Math.abs(planePos.x - f.x) < f.w / 2 + radius &&
        Math.abs(planePos.z - f.z) < f.d / 2 + radius
      ) return true;
    }
    return false;
  }

  function update(dt, t, planePos) {
    for (const g of gates) {
      if (!g.passed) g.group.rotation.z += dt * 0.5;
    }
    obstacles.update(dt, t);
    obstacles.setLast(planePos);
    lastPos = lastPos || new THREE.Vector3();
    lastPos.copy(planePos);
  }

  const total = gates.length;
  return {
    group,
    curve,
    update,
    checkGates,
    checkNearMiss,
    checkObstacles,
    checkFinish,
    collide,
    reset,
    spawn: curve.getPointAt(0),
    spawnTangent: curve.getTangentAt(0),
    get passed() { return gates.filter((g) => g.passed).length; },
    get total() { return total; },
  };
}
