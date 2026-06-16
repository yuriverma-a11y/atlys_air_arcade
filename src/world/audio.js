/*
 * All audio is synthesized in WebAudio at runtime: no downloads, no
 * keys. One looping engine bed whose pitch follows boost, plus short
 * cues. Unlocked by the Play button gesture. M toggles mute.
 */
// engine voices: a sub sine for body, two detuned saws for the turbine
const ENGINE_FREQS = [40, 67, 101];
const ENGINE_TYPES = ['sine', 'sawtooth', 'sawtooth'];
const ENGINE_GAINS = [0.6, 0.22, 0.16];

export function createAudio() {
  let ac = null;
  let master = null;
  let engineGain = null;
  let engineOsc = [];
  let engineLP = null;
  let engineNoiseGain = null;
  let boosting = false;
  let muted = false;
  try { muted = localStorage.getItem('atlysAirMuted') === '1'; } catch (e) { /* private mode */ }

  function ensure() {
    if (ac) return;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ac.destination);
  }

  function tone({ f, slide, dur, vol = 0.08, type = 'sine', at = 0 }) {
    if (!ac) return;
    const t = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function thud(dur = 0.3, vol = 0.2) {
    if (!ac) return;
    const t = ac.currentTime;
    const n = ac.createBufferSource();
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += ((Math.random() * 2 - 1) - lp) * 0.18;
      d[i] = lp * (1 - i / len);
    }
    n.buffer = buf;
    const g = ac.createGain();
    g.gain.value = vol;
    n.connect(g).connect(master);
    n.start(t);
  }

  function startEngine() {
    if (!ac || engineOsc.length) return;
    engineGain = ac.createGain();
    engineGain.gain.value = 0.0;
    // a gentle resonant lowpass keeps it warm, not buzzy; boost opens it
    engineLP = ac.createBiquadFilter();
    engineLP.type = 'lowpass';
    engineLP.frequency.value = 360;
    engineLP.Q.value = 0.8;
    engineGain.connect(engineLP).connect(master);

    for (let i = 0; i < ENGINE_FREQS.length; i++) {
      const o = ac.createOscillator();
      o.type = ENGINE_TYPES[i];
      o.frequency.value = ENGINE_FREQS[i];
      if (i > 0) o.detune.value = i === 1 ? -7 : 9; // slight detune: a fuller turbine
      const g = ac.createGain();
      g.gain.value = ENGINE_GAINS[i];
      o.connect(g).connect(engineGain);
      o.start();
      engineOsc.push(o);
    }

    // a soft band of filtered noise for the air rush that says "jet"
    const noise = ac.createBufferSource();
    const len = ac.sampleRate * 2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noise.buffer = buf;
    noise.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 0.7;
    engineNoiseGain = ac.createGain();
    engineNoiseGain.gain.value = 0.05;
    noise.connect(bp).connect(engineNoiseGain).connect(master);
    noise.start();

    engineGain.gain.linearRampToValueAtTime(0.15, ac.currentTime + 1.2);
  }

  return {
    /* call from the Play click: browsers need the gesture */
    unlock() {
      ensure();
      if (ac.state === 'suspended') ac.resume();
      startEngine();
    },
    setBoost(on) {
      if (!engineOsc.length) return;
      boosting = on; // setEngine applies the pitch each frame
      engineGain.gain.setTargetAtTime(on ? 0.2 : 0.15, ac.currentTime, 0.3);
      engineLP.frequency.setTargetAtTime(on ? 900 : 360, ac.currentTime, 0.3); // open up on boost
      if (engineNoiseGain) engineNoiseGain.gain.setTargetAtTime(on ? 0.11 : 0.05, ac.currentTime, 0.3);
      if (on) tone({ f: 180, slide: 760, dur: 0.45, vol: 0.045, type: 'triangle' }); // boost whoosh, softer
    },
    /* continuous engine pitch with airspeed (0..1), times the boost factor */
    setEngine(speedFrac) {
      if (!engineOsc.length) return;
      const k = (1 + speedFrac * 0.35) * (boosting ? 1.4 : 1);
      for (let i = 0; i < engineOsc.length; i++) {
        engineOsc[i].frequency.setTargetAtTime(ENGINE_FREQS[i] * k, ac.currentTime, 0.3);
      }
    },
    suspend() { if (ac && ac.state === 'running') ac.suspend(); },
    resume() { if (ac && ac.state === 'suspended') ac.resume(); },
    /* the checkpoint gate: a bright confident two note rise */
    gate() {
      tone({ f: 660, dur: 0.1, vol: 0.07, type: 'triangle' });
      tone({ f: 990, dur: 0.14, vol: 0.07, type: 'triangle', at: 0.06 });
      tone({ f: 1320, dur: 0.2, vol: 0.05, type: 'sine', at: 0.12 });
    },
    coin() { tone({ f: 880, slide: 1320, dur: 0.12, vol: 0.07 }); },
    token() {
      tone({ f: 740, dur: 0.1, vol: 0.07, type: 'triangle' });
      tone({ f: 1180, dur: 0.16, vol: 0.06, type: 'triangle', at: 0.07 });
    },
    evisa() {
      tone({ f: 659, dur: 0.15, vol: 0.07 });
      tone({ f: 988, dur: 0.22, vol: 0.06, at: 0.09 });
    },
    shieldUp() { tone({ f: 420, slide: 800, dur: 0.3, vol: 0.08 }); },
    hit() {
      thud(0.32, 0.3);
      tone({ f: 150, slide: 60, dur: 0.34, vol: 0.14, type: 'sawtooth' });
    },
    denied() {
      tone({ f: 220, dur: 0.16, vol: 0.09, type: 'square' });
      tone({ f: 174, dur: 0.28, vol: 0.09, type: 'square', at: 0.15 });
    },
    stamp() {
      thud(0.18, 0.26);
      tone({ f: 523, dur: 0.13, vol: 0.07, at: 0.05 });
      tone({ f: 784, dur: 0.3, vol: 0.08, at: 0.16 });
    },
    arrive() {
      tone({ f: 523, dur: 0.12, vol: 0.06 });
      tone({ f: 659, dur: 0.12, vol: 0.06, at: 0.1 });
      tone({ f: 784, dur: 0.24, vol: 0.07, at: 0.2 });
    },
    over() {
      tone({ f: 392, dur: 0.2, vol: 0.07 });
      tone({ f: 330, dur: 0.2, vol: 0.07, at: 0.17 });
      tone({ f: 262, dur: 0.45, vol: 0.08, at: 0.34 });
    },
    click() { tone({ f: 620, dur: 0.06, vol: 0.05, type: 'triangle' }); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      ensure();
      master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.05);
      try { localStorage.setItem('atlysAirMuted', muted ? '1' : '0'); } catch (e) { /* ok */ }
      return muted;
    },
  };
}
