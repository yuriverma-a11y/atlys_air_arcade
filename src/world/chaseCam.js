import * as THREE from 'three';

/*
 * Arcade chase camera. A close hero follow behind and above the jet,
 * looking past the nose. The feel comes from the juice:
 *   - FOV surges with speed and punches out on boost
 *   - the camera shakes when boosting (and briefly on a hit kick)
 *   - it rolls a fraction of the bank into the horizon
 *   - it pulls back a touch with speed so the jet sits deeper in frame
 * All of it scales with how fast you are actually going, so speed is
 * something you feel, not just a number.
 */
const BACK = 24;
const UP = 7.5;
const AHEAD = 30;
const DAMP = 6.5;
const FOV_BASE = 62;
const FOV_SPAN = 26;     // adds toward this at boost speed: the surge

const _wanted = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _look = new THREE.Vector3();
const _up = new THREE.Vector3();
const _viewDir = new THREE.Vector3();
const _shake = new THREE.Vector3();
const _q = new THREE.Quaternion();

export function createChaseCam(camera) {
  const camPos = new THREE.Vector3();
  let snapped = false;
  let fov = FOV_BASE;
  let kick = 0; // transient hit shake

  function addKick(amount) { kick = Math.min(1.5, kick + amount); }

  function update(dt, flight, boosting, speedFrac) {
    const s = flight.state;
    _fwd.set(0, 0, -1).applyQuaternion(s.quat);

    // pull back and up slightly with speed
    const back = BACK * (1 + speedFrac * 0.5);
    _wanted.copy(s.pos).addScaledVector(_fwd, -back);
    _wanted.y = s.pos.y + UP - _fwd.y * 12;

    if (!snapped) {
      camPos.copy(_wanted);
      snapped = true;
    } else {
      camPos.lerp(_wanted, 1 - Math.exp(-DAMP * dt));
    }

    _look.copy(s.pos).addScaledVector(_fwd, AHEAD);

    // shake: a fast jitter scaled by boost and any hit kick
    kick = Math.max(0, kick - dt * 2.4);
    const shakeAmt = (boosting ? 0.5 * speedFrac : 0) + kick;
    if (shakeAmt > 0.001) {
      const t = performance.now();
      _shake.set(
        Math.sin(t * 0.09) * shakeAmt,
        Math.cos(t * 0.11) * shakeAmt,
        0
      );
      camPos.add(_shake);
    }

    camera.position.copy(camPos);
    // roll a fraction of the bank into the horizon
    _viewDir.copy(_look).sub(camPos).normalize();
    _q.setFromAxisAngle(_viewDir, s.bank * 0.26);
    _up.set(0, 1, 0).applyQuaternion(_q);
    camera.up.copy(_up);
    camera.lookAt(_look);

    const target = FOV_BASE + FOV_SPAN * speedFrac + (boosting ? 6 : 0);
    fov += (target - fov) * (1 - Math.exp(-5.0 * dt));
    if (Math.abs(fov - camera.fov) > 0.04) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  return {
    update,
    addKick,
    snap() { snapped = false; },
  };
}
