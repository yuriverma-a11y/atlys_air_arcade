/*
 * M1 HUD: the feel readouts. Combo multiplier front and center (it
 * pops when it climbs), score, speed, boost meter, gate progress.
 * Premium and quiet, brand navy and orange, no emojis, no dashes.
 */
export function createHud() {
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = `
    <img class="h-logo" src="/assets/atlys-logo.png" alt="Atlys Air" />
    <div class="h-top">
      <div class="h-gates"><span id="h-gatenum">0</span><label>GATES</label></div>
      <div class="h-shield" id="h-shield"></div>
      <div class="h-score"><span id="h-score">0</span><label>SCORE</label></div>
    </div>
    <div class="h-combo" id="h-combo"><span id="h-combonum">1</span><i>x</i></div>
    <div class="h-toast" id="h-toast"></div>
    <div class="h-bottom">
      <div class="h-speed"><span id="h-speed">0</span><label>KM/H</label></div>
      <div class="h-boostwrap">
        <div class="h-boosttrack"><div class="h-boostfill" id="h-boost"></div></div>
        <label>BOOST</label>
      </div>
    </div>
    <button class="h-sound" id="h-sound">SOUND ON</button>
    <div class="h-joy" id="h-joy"><div class="h-joynub" id="h-joynub"></div></div>
    <button class="h-boostbtn" id="h-boostbtn">BOOST</button>
  `;
  document.body.appendChild(root);
  const q = (id) => root.querySelector('#' + id);
  const els = {
    gatenum: q('h-gatenum'), score: q('h-score'), combo: q('h-combo'),
    combonum: q('h-combonum'), toast: q('h-toast'), shield: q('h-shield'),
    speed: q('h-speed'), boost: q('h-boost'), sound: q('h-sound'),
    joy: q('h-joy'), joynub: q('h-joynub'), boostbtn: q('h-boostbtn'),
  };
  let lastCombo = 1;
  let toastTimer = null;

  return {
    setGates(n, total) { els.gatenum.textContent = `${n}/${total}`; },
    setShield(charges, max) {
      els.shield.innerHTML = '';
      for (let i = 0; i < max; i++) {
        const pip = document.createElement('div');
        pip.className = 'h-pip' + (i < charges ? ' on' : '');
        els.shield.appendChild(pip);
      }
    },
    setScore(s) { els.score.textContent = s.toLocaleString('en-US'); },
    setSpeed(kmh) { els.speed.textContent = Math.round(kmh); },
    setBoost(frac) {
      els.boost.style.width = `${Math.round(frac * 100)}%`;
      els.boost.classList.toggle('low', frac < 0.25);
    },
    setCombo(mult) {
      els.combonum.textContent = mult;
      els.combo.classList.toggle('show', mult > 1);
      if (mult > lastCombo) {
        els.combo.classList.remove('pop');
        void els.combo.offsetWidth;
        els.combo.classList.add('pop');
      }
      lastCombo = mult;
    },
    toast(msg, tone = '') {
      els.toast.textContent = msg;
      els.toast.className = 'h-toast show ' + tone;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { els.toast.className = 'h-toast'; }, 1400);
    },
    bindSound(audio) {
      const sync = () => { els.sound.textContent = audio.muted ? 'SOUND OFF' : 'SOUND ON'; };
      sync();
      els.sound.onclick = () => { audio.toggleMute(); sync(); };
      window.addEventListener('keydown', (e) => { if (e.code === 'KeyM') { audio.toggleMute(); sync(); } });
    },
    enableTouchUi(input) {
      els.boostbtn.classList.add('show');
      els.joy.classList.add('on');
      const press = (v) => (e) => { e.preventDefault(); input.setBoostTouch(v); };
      els.boostbtn.addEventListener('touchstart', press(true), { passive: false });
      els.boostbtn.addEventListener('touchend', press(false));
      els.boostbtn.addEventListener('touchcancel', press(false));
    },
    updateJoystick(touch) {
      if (touch.id === null) {
        els.joy.classList.remove('active');
        els.joy.style.left = '';
        els.joy.style.top = '';
        els.joy.style.bottom = '';
        els.joynub.style.transform = 'translate(0px, 0px)';
        return;
      }
      els.joy.classList.add('active');
      els.joy.style.left = `${touch.ox}px`;
      els.joy.style.top = `${touch.oy}px`;
      els.joy.style.bottom = 'auto';
      els.joynub.style.transform = `translate(${touch.x * 30}px, ${-touch.y * 30}px)`;
    },
  };
}
