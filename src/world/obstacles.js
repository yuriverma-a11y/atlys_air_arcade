import * as THREE from 'three';

/*
 * The visa pain, floating in the route as barriers to dodge. Red
 * rejection seals (gates are orange, hazards are red) that rotate and
 * drift across the lane. Hit one and AtlysProtect takes a charge;
 * cleanly passing one feeds the combo, so weaving through the
 * rejections is rewarded.
 */
const RED = '#d83a2a';
const STAMP_R = 26;
const STAMP_WORDS = ['DENIED', 'REJECTED', 'RESUBMIT', 'PENDING'];

function stampTexture(word) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = '#fff0ec';
  g.fillStyle = '#fff0ec';
  g.lineWidth = 12;
  g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 5;
  g.beginPath(); g.arc(128, 128, 92, 0, Math.PI * 2); g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 44px Inter, sans-serif';
  g.fillText(word, 128, 122);
  g.font = '700 16px Inter, sans-serif';
  g.fillText('VISA OFFICE', 128, 168);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// placement along the course: t in (0,1), with a lateral offset so the
// player must steer off the racing line to dodge. Spaced between the
// gates. Fewer than before, and never blocking the whole lane.
const SLOTS = [
  { t: 0.12, lat: 34 },
  { t: 0.22, lat: -42 },
  { t: 0.32, lat: 36 },
  { t: 0.42, lat: -38 },
  { t: 0.52, lat: 40 },
  { t: 0.62, lat: -34 },
  { t: 0.72, lat: 38 },
  { t: 0.82, lat: -40 },
  { t: 0.90, lat: 30 },
];

export function createObstacles(curve) {
  const group = new THREE.Group();
  const items = [];
  const stampTex = STAMP_WORDS.map(stampTexture);

  const _rel = new THREE.Vector3();
  let lastPos = null;

  for (let i = 0; i < SLOTS.length; i++) {
    const slot = SLOTS[i];
    const center = curve.getPointAt(slot.t);
    const tangent = curve.getTangentAt(slot.t).normalize();
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(STAMP_R, 3, 8, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(RED).multiplyScalar(1.5) })
    );
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(STAMP_R - 2, 28),
      new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(STAMP_R - 2, 28),
      new THREE.MeshBasicMaterial({ map: stampTex[i % stampTex.length], transparent: true, side: THREE.DoubleSide })
    );
    face.position.z = 0.4;
    g.add(disc, face, ring);
    g.position.copy(center).add(new THREE.Vector3(slot.lat, 0, 0));
    g.lookAt(g.position.clone().add(tangent));
    group.add(g);
    items.push({
      group: g,
      pos: g.position.clone(),
      normal: tangent.clone(),
      baseX: g.position.x,
      drift: 24,
      spin: (i % 2 ? 1 : -1) * 0.6,
      consumed: false,
      counted: false,
    });
  }

  function update(dt, t) {
    for (const it of items) {
      it.group.rotation.z += it.spin * dt;
      it.group.position.x = it.baseX + Math.sin(t * 0.6 + it.baseX) * it.drift;
      it.pos.copy(it.group.position);
    }
  }

  /* 'hit' the frame the plane touches a seal, 'dodge' the frame it
   * passes one cleanly, else null. */
  function check(planePos, planeR) {
    let result = null;
    for (const it of items) {
      if (it.consumed || it.counted) continue;
      // direct touch
      if (_rel.copy(planePos).sub(it.pos).lengthSq() < (STAMP_R + planeR) ** 2) {
        it.consumed = true;
        result = 'hit';
        continue;
      }
      // passed its plane without touching it
      if (lastPos) {
        const prev = _rel.copy(lastPos).sub(it.pos).dot(it.normal);
        const side = _rel.copy(planePos).sub(it.pos).dot(it.normal);
        if (prev < 0 && side >= 0) {
          it.counted = true;
          result = result || 'dodge';
        }
      }
    }
    return result;
  }

  function setLast(planePos) {
    lastPos = lastPos || new THREE.Vector3();
    lastPos.copy(planePos);
  }

  function reset() {
    for (const it of items) {
      it.consumed = false;
      it.counted = false;
      it.group.visible = true;
    }
    lastPos = null;
  }

  return { group, update, check, setLast, reset };
}
