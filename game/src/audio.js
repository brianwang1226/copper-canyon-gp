// Synthesised WebAudio sounds: no audio files, nothing loaded.
// The engine is two detuned oscillators whose pitch follows your speed;
// everything else is a short beep or a burst of filtered noise.

let ctx = null;
let engine = null;
let engineGain = null;
let skidNoise = null;
let skidGain = null;
let muted = false;

/** Start the audio graph. Call from a user gesture; safe to call twice. */
export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineGain.connect(ctx.destination);
    engine = [ctx.createOscillator(), ctx.createOscillator()];
    engine[0].type = 'sawtooth';
    engine[1].type = 'square';
    engine[0].frequency.value = 70;
    engine[1].frequency.value = 71;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 900;
    engine[0].connect(low);
    engine[1].connect(low);
    low.connect(engineGain);
    engine[0].start();
    engine[1].start();

    const len = ctx.sampleRate * 0.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    skidNoise = ctx.createBufferSource();
    skidNoise.buffer = buffer;
    skidNoise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1200;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidNoise.connect(band);
    band.connect(skidGain);
    skidGain.connect(ctx.destination);
    skidNoise.start();
  } catch {
    ctx = null;
  }
}

/** Mute or unmute everything. Returns the new state. */
export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = 0;
  if (skidGain) skidGain.gain.value = 0;
  return muted;
}

/** The engine follows your speed and throttle, every frame. */
export function updateEngine(speedRatio, throttle, drifting, offTrack) {
  if (!ctx || muted || !engineGain) return;
  const t = ctx.currentTime;
  const freq = 62 + speedRatio * 175 + throttle * 22;
  engine[0].frequency.setTargetAtTime(freq, t, 0.05);
  engine[1].frequency.setTargetAtTime(freq * 1.005 + 2, t, 0.05);
  engineGain.gain.setTargetAtTime(0.028 + throttle * 0.03 + speedRatio * 0.02, t, 0.08);
  skidGain.gain.setTargetAtTime(drifting || offTrack ? 0.05 : 0, t, 0.05);
}

/** One short beep: the countdown, a lap, a warning. */
export function beep(freq, dur = 0.12, type = 'sine', vol = 0.12) {
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Sound is garnish; a silent game still races.
  }
}

/** A two-note chime for a finished lap. */
export function lapChime() {
  beep(660, 0.1);
  setTimeout(() => beep(880, 0.16), 110);
}

/** A low thud for a wall scrape. */
export function thud() {
  beep(90, 0.18, 'triangle', 0.2);
}
