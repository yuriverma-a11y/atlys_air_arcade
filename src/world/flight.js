import * as THREE from 'three';

/*
 * Flight dynamics. A real force model, tuned forgiving:
 *
 *   thrust   along the body forward axis, driven by an auto throttle
 *            that holds cruise speed (boost raises the target)
 *   lift     q S CL along body up, CL linear in angle of attack with a
 *            soft stall past alphaStall
 *   drag     q S (CD0 + k CL^2) opposite the airflow
 *   gravity  straight down
 *
 * Orientation is a quaternion driven by commanded body rates (aileron,
 * elevator, with auto coordinated yaw), plus a weathervane torque that
 * eases the nose toward the velocity vector, which gives the whole
 * model its stability. Bank to turn falls out of the physics: roll
 * tips the lift vector and the lift carves the turn.
 *
 * Local frame: +X east, +Y up, +Z south. Body forward is -Z at yaw 0
 * (facing north). All tuning constants live in FLIGHT.
 */
/*
 * Arcade tune of the aerodynamic model. The real force physics stay
 * (lift, drag, thrust, gravity, bank to turn), but everything is
 * punchier and snappier than a sim: faster roll, sharper pitch, a
 * brisk cruise so the canyon rushes past, and a low ceiling that keeps
 * the player down among the towers where the speed reads. Forgiving:
 * generous stall, auto coordinated turns, soft floor and ceiling.
 */
export const FLIGHT = {
  mass: 4200,            // kg, lighter so it darts
  wingArea: 34,          // m^2
  rho: 1.225,            // air density
  CL0: 0.34,
  CLa: 4.8,              // lift slope per radian
  alphaStall: 0.34,      // forgiving stall
  CD0: 0.026,
  kInduced: 0.055,
  thrustMax: 78000,      // N
  cruiseSpeed: 120,      // m/s, the city really rushes by now
  boostSpeed: 215,       // m/s while boosting: the big surge
  throttleGain: 2100,    // N per m/s of speed error
  rollRateMax: 3.4,      // rad/s, snappy banking
  pitchRateMax: 1.7,     // rad/s
  rateResponse: 8.0,     // crisp commanded rate smoothing
  maxBank: 1.25,         // rad (~72 deg): hard arcade carves
  bankGain: 6.0,         // roll chases the commanded bank hard
  weathervane: 1.8,      // nose-follows-velocity strength
  vyDamp: 0.004,         // altitude-rate trim damping, hands off
  stallDrop: 2.0,        // nose down authority past stall
  minAGL: 14,            // soft floor above the streets, meters
  ceiling: 360,          // low: keeps the player in the canyon
  // arcade turn authority: the stick also yaws the whole aircraft, so
  // turns are tight and responsive instead of a wide realistic carve.
  // This is what makes threading gates feel good rather than floaty.
  // Bumped with the higher cruise so gates stay easy to line up.
  turnAssist: 1.05,      // rad/s of heading yaw at full stick
  rudderAuthority: 1.1,  // Q/E manual flat yaw
};

const _q = new THREE.Quaternion();
const _f = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();
const _vb = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _force = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

export function createFlight(spawn, tuning = {}) {
  // tuning overrides the default jet profile (photoreal mode passes a
  // heavy airliner profile; Classic mode passes nothing)
  const F = { ...FLIGHT, ...tuning };
  const state = {
    pos: new THREE.Vector3().copy(spawn.pos),
    vel: new THREE.Vector3(),
    quat: new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      -THREE.MathUtils.degToRad(spawn.bearing)
    ),
    rate: new THREE.Vector3(),  // smoothed body rates: x pitch, y yaw, z roll
    airspeed: 0,
    alpha: 0,
    stalled: false,
    throttle: 0,
    bank: 0,
  };
  // start at cruise so the opening seconds feel airborne, not falling
  _f.set(0, 0, -1).applyQuaternion(state.quat);
  state.vel.copy(_f).multiplyScalar(F.cruiseSpeed);

  function step(dt, input, boosting, groundY) {
    // ---- body axes ----
    const fwd = _f.set(0, 0, -1).applyQuaternion(state.quat);
    const up = _up.set(0, 1, 0).applyQuaternion(state.quat);
    const right = _right.set(1, 0, 0).applyQuaternion(state.quat);
    state.bank = Math.asin(THREE.MathUtils.clamp(right.y, -1, 1));

    // ---- airflow ----
    const V = Math.max(state.vel.length(), 0.01);
    state.airspeed = V;
    _vb.copy(state.vel).applyQuaternion(_q.copy(state.quat).invert());
    state.alpha = Math.atan2(_vb.y === 0 && _vb.z === 0 ? 0 : -_vb.y, -_vb.z || 0.01);
    const qDyn = 0.5 * F.rho * V * V;

    // ---- lift with soft stall ----
    let CL = F.CL0 + F.CLa * state.alpha;
    const overStall = Math.abs(state.alpha) - F.alphaStall;
    state.stalled = overStall > 0;
    if (state.stalled) CL *= Math.max(0.35, 1 - overStall * 5);
    CL = THREE.MathUtils.clamp(CL, -1.2, 1.7);
    const lift = qDyn * F.wingArea * CL;

    // ---- drag ----
    const CD = F.CD0 + F.kInduced * CL * CL;
    const drag = qDyn * F.wingArea * CD;

    // ---- auto throttle ----
    const targetV = boosting ? F.boostSpeed : F.cruiseSpeed;
    const thrustWanted = drag + (targetV - V) * F.throttleGain;
    const thrust = THREE.MathUtils.clamp(thrustWanted, 0, F.thrustMax * (boosting ? 1 : 0.72));
    state.throttle = thrust / F.thrustMax;

    // ---- sum forces ----
    _force.set(0, -9.81 * F.mass, 0);                       // gravity
    _force.addScaledVector(fwd, thrust);                     // thrust
    _force.addScaledVector(up, lift);                        // lift
    _force.addScaledVector(state.vel, -drag / V);            // drag
    state.vel.addScaledVector(_force, dt / F.mass);
    state.pos.addScaledVector(state.vel, dt);

    // ---- commanded rates (smoothed) ----
    // The stick commands a bank ANGLE, not a raw roll rate: hold left
    // for a steady carve, release and the wings level themselves.
    const targetBank = -input.steer.x * F.maxBank;
    const cmdRoll = THREE.MathUtils.clamp(
      (targetBank - state.bank) * F.bankGain,
      -F.rollRateMax,
      F.rollRateMax
    );
    let cmdPitch = input.steer.y * F.pitchRateMax;
    // coordinated turn: banked lift needs a matching yaw rate
    const cmdYaw = (9.81 / Math.max(V, 20)) * Math.sin(state.bank) * 1.0;
    // stall: the nose drops no matter what the stick says
    if (state.stalled) cmdPitch -= overStall * F.stallDrop;

    const k = 1 - Math.exp(-F.rateResponse * dt);
    state.rate.x += (cmdPitch - state.rate.x) * k;
    state.rate.y += (cmdYaw - state.rate.y) * k;
    state.rate.z += (cmdRoll - state.rate.z) * k;

    _q.set(
      state.rate.x * dt * 0.5,
      state.rate.y * dt * 0.5,
      state.rate.z * dt * 0.5,
      1
    ).normalize();
    state.quat.multiply(_q);

    // ---- weathervane with load factor trim ----
    // The nose eases toward the velocity vector, offset by the trim
    // angle of attack that makes lift balance weight at this speed AND
    // this bank (a turn needs lift = mg / cos(bank), which is what
    // actually carves the heading around). A small vertical speed term
    // holds altitude hands off without fighting deliberate climbs.
    if (V > 8) {
      const loadFactor = 1 / Math.max(Math.cos(state.bank), 0.4);
      let alphaTrim = THREE.MathUtils.clamp(
        ((9.81 * F.mass * loadFactor) / (qDyn * F.wingArea) - F.CL0) / F.CLa,
        -0.04,
        0.16
      );
      const handsOff = 1 - Math.min(1, Math.abs(input.steer.y) * 2);
      alphaTrim += THREE.MathUtils.clamp(-state.vel.y * F.vyDamp, -0.03, 0.03) * handsOff;
      const vdir = _vb.copy(state.vel).normalize();
      // rotate the target up by alphaTrim around the body right axis
      _q.setFromAxisAngle(right, alphaTrim);
      vdir.applyQuaternion(_q);
      _axis.crossVectors(fwd, vdir);
      const mis = _axis.length();
      if (mis > 1e-5) {
        _axis.normalize();
        _q.setFromAxisAngle(_axis, mis * F.weathervane * dt);
        state.quat.premultiply(_q);
      }
    }
    state.quat.normalize();

    // ---- heading yaw: turn assist and rudder ----
    // Physical coordinated turns at airliner speed are very wide, so a
    // turn assist on the stick and the manual rudder (Q/E) both rotate
    // the whole aircraft (heading AND velocity) about world up for a
    // responsive flat turn. Gated by tuning, so the Classic jet, which
    // sets neither, is unaffected and keeps its pure bank-to-turn.
    const headingYaw =
      (-input.steer.x * (F.turnAssist ?? 0) - (input.rudder ?? 0) * (F.rudderAuthority ?? 0)) * dt;
    if (headingYaw !== 0) {
      _q.setFromAxisAngle(_worldUp, headingYaw);
      state.vel.applyQuaternion(_q);
      state.quat.premultiply(_q);
      state.quat.normalize();
    }

    // ---- terrain floor and soft ceiling ----
    const floor = groundY + F.minAGL;
    if (state.pos.y < floor) {
      state.pos.y = floor;
      if (state.vel.y < 0) state.vel.y *= -0.25;  // soft skip off the deck
    }
    if (state.pos.y > F.ceiling && state.vel.y > 0) {
      state.vel.y *= 1 - Math.min(1, (state.pos.y - F.ceiling) / 80) * 3 * dt;
    }
  }

  return { state, step };
}
