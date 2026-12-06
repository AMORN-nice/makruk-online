// เสียงเอฟเฟกต์ สังเคราะห์ด้วย Web Audio (ไม่ต้องใช้ไฟล์เสียง)
window.Sound = (function () {
  let ctx = null;
  let muted = localStorage.getItem('makruk-muted') === '1';

  function ac() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // เบราว์เซอร์ต้องให้ผู้ใช้แตะก่อนจึงเล่นเสียงได้
  ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { try { ac(); } catch (e) {} }, { once: true }));

  // เสียงไม้กระทบ: noise สั้น ๆ ผ่าน bandpass
  function knock(t, freq, dur, gain) {
    const c = ac();
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 3;
    const g = c.createGain(); g.gain.value = gain;
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t);
  }

  function tone(t, freq, dur, gain, type = 'sine', slideTo) {
    const c = ac();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  const SFX = {
    select: (t) => tone(t, 880, 0.06, 0.05, 'triangle'),
    move: (t) => { knock(t, 1800, 0.06, 0.9); tone(t, 220, 0.08, 0.12, 'sine', 160); },
    capture: (t) => { knock(t, 1200, 0.09, 1.1); knock(t + 0.05, 2400, 0.05, 0.6); tone(t, 160, 0.14, 0.18, 'sine', 90); },
    promote: (t) => [660, 880, 1320].forEach((f, i) => tone(t + i * 0.07, f, 0.18, 0.08, 'triangle')),
    check: (t) => { tone(t, 988, 0.12, 0.1, 'square'); tone(t + 0.13, 740, 0.18, 0.08, 'square'); },
    start: (t) => [523, 659, 784].forEach((f, i) => tone(t + i * 0.09, f, 0.2, 0.08, 'triangle')),
    win: (t) => [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.12, f, i === 3 ? 0.5 : 0.18, 0.1, 'triangle')),
    lose: (t) => [392, 349, 311, 262].forEach((f, i) => tone(t + i * 0.16, f, i === 3 ? 0.5 : 0.2, 0.08, 'sine')),
    draw: (t) => { tone(t, 523, 0.25, 0.08, 'triangle'); tone(t + 0.2, 523, 0.35, 0.08, 'triangle'); },
    tick: (t) => tone(t, 1500, 0.03, 0.05, 'square'),
    join: (t) => { tone(t, 660, 0.1, 0.07, 'triangle'); tone(t + 0.1, 990, 0.16, 0.07, 'triangle'); },
  };

  return {
    play(name) {
      if (muted || !SFX[name]) return;
      try { const c = ac(); SFX[name](c.currentTime + 0.01); } catch (e) {}
    },
    get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('makruk-muted', muted ? '1' : '0'); return muted; },
  };
})();
