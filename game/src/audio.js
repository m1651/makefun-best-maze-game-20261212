// Generated sound: every noise Lanterndeep makes is synthesised with
// WebAudio at run time. No audio files, nothing loaded.
let ctx = null;
let master = null;
let muted = false;
let ambientNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startAmbient();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

function tone(freq, dur, type, gain, when = 0, slideTo = null) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function startAmbient() {
  if (!ctx || ambientNodes) return;
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 55;
  osc2.type = 'triangle';
  osc2.frequency.value = 82.5;
  g.gain.value = 0.018;
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 0.008;
  lfo.connect(lfoGain).connect(g.gain);
  osc.connect(g);
  osc2.connect(g);
  g.connect(master);
  osc.start();
  osc2.start();
  lfo.start();
  ambientNodes = { osc, osc2, g };
}

export function footstep() {
  if (!ctx) return;
  const dur = 0.07;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.11;
  src.connect(filter).connect(g).connect(master);
  src.start();
}

export function shardChime(count) {
  const base = 660 * Math.pow(1.059, Math.min(count, 8));
  tone(base, 0.35, 'sine', 0.16);
  tone(base * 1.5, 0.4, 'sine', 0.1, 0.05);
}

export function keyFanfare() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.45, 'triangle', 0.16, i * 0.09));
}

export function sealedThud() {
  tone(110, 0.25, 'sine', 0.2, 0, 70);
  tone(220, 0.18, 'triangle', 0.08, 0.02);
}

export function winArpeggio() {
  [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
    tone(f, 0.7, 'triangle', 0.17, i * 0.11);
    tone(f / 2, 0.7, 'sine', 0.07, i * 0.11);
  });
}

export function clickSound() {
  tone(880, 0.08, 'sine', 0.08);
}
