// Tiny synthesized sound for Ashenvale: every effect is built with the
// Web Audio API at run time, so the game ships no sound files at all.
// Audio starts only after the player's first gesture (browser policy).
let ctx = null;
let muted = false;
let crackle = null;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (crackle) crackle.gain.value = muted ? 0 : 0.05;
  return muted;
}

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    ctx = new AudioContext();
    startCrackle();
  } catch {
    ctx = null;
  }
}

function startCrackle() {
  // Looping filtered noise, quiet, like a distant hearth. It only ever
  // sounds once the player has gestured, and its gain follows mute.
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.value = muted ? 0 : 0.05;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
  crackle = { gain };
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

function noiseBurst(dur, vol, freq) {
  if (!ctx || muted) return;
  try {
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export const sfx = {
  chop() {
    noiseBurst(0.08, 0.5, 900);
    tone(140, 0.08, 'triangle', 0.25, 70);
  },
  mine() {
    noiseBurst(0.06, 0.45, 2400);
    tone(320, 0.05, 'square', 0.12, 180);
  },
  pickup() {
    tone(660, 0.09, 'sine', 0.3, 990);
  },
  eat() {
    tone(300, 0.12, 'sine', 0.3, 180);
    tone(520, 0.1, 'sine', 0.22, 700);
  },
  craft() {
    tone(392, 0.1, 'triangle', 0.3);
    tone(523, 0.12, 'triangle', 0.3);
    tone(659, 0.16, 'triangle', 0.3);
  },
  hit() {
    noiseBurst(0.1, 0.5, 500);
    tone(180, 0.12, 'sawtooth', 0.2, 60);
  },
  hurt() {
    tone(220, 0.25, 'sawtooth', 0.3, 90);
  },
  wolfDie() {
    tone(300, 0.35, 'sawtooth', 0.25, 50);
  },
  howl() {
    tone(420, 0.9, 'sine', 0.16, 640);
  },
  dawn() {
    tone(523, 0.2, 'sine', 0.25);
    tone(784, 0.35, 'sine', 0.22);
  },
  gameOver() {
    tone(392, 0.3, 'triangle', 0.3, 370);
    tone(311, 0.4, 'triangle', 0.3, 280);
    tone(233, 0.7, 'triangle', 0.3, 180);
  },
  denied() {
    tone(160, 0.12, 'square', 0.18, 120);
  },
};
