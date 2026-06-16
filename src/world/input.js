/*
 * Unified input. steer.x is aileron (-1 left, 1 right), steer.y is
 * elevator (-1 dive, 1 climb). Boost is Shift or Space, or the touch
 * button. Touch: first finger is a floating joystick. Map gestures are
 * disabled by the caller, flight owns the screen.
 */
export function createInput() {
  const keys = new Set();
  const touch = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  let boostTouch = false;

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // window level: no overlay or canvas hit-testing quirk can eat the
  // joystick. Touches that start on real UI (buttons, panels) pass.
  window.addEventListener('touchstart', (e) => {
    if (e.target.closest && e.target.closest('button, .panel, a')) return;
    for (const t of e.changedTouches) {
      if (touch.id === null) {
        touch.id = t.identifier;
        touch.ox = t.clientX;
        touch.oy = t.clientY;
        touch.x = 0;
        touch.y = 0;
      }
    }
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    const radius = Math.min(window.innerWidth, window.innerHeight) * 0.17;
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) {
        touch.x = clamp((t.clientX - touch.ox) / radius, -1, 1);
        touch.y = clamp(-(t.clientY - touch.oy) / radius, -1, 1);
      }
    }
  }, { passive: true });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) {
        touch.id = null;
        touch.x = 0;
        touch.y = 0;
      }
    }
  };
  window.addEventListener('touchend', endTouch, { passive: true });
  window.addEventListener('touchcancel', endTouch, { passive: true });

  const api = {
    steer: { x: 0, y: 0 },
    rudder: 0,          // Q/E yaw: swings the tail to flatten a turn
    boost: false,
    setBoostTouch(v) { boostTouch = v; },
    get touchState() { return touch; },
    update() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
      if (touch.id !== null) {
        x = touch.x;
        y = touch.y;
      }
      api.steer.x = clamp(x, -1, 1);
      api.steer.y = clamp(y, -1, 1);
      let r = 0;
      if (keys.has('KeyQ')) r -= 1;
      if (keys.has('KeyE')) r += 1;
      api.rudder = clamp(r, -1, 1);
      api.boost = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space') || boostTouch;
    },
  };
  return api;
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
