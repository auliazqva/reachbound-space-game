// audio.js — one job: small synthesized sound, made live with WebAudio so
// the game ships no audio files at all. A soft thrust hum, a rising scan
// sweep, a three-note discovery chime and a low hull alarm. Everything is
// optional and silent until the player's first key or click.

export function createAudio() {
  let ctx = null;
  let thrustOsc = null;
  let thrustGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    thrustOsc = ctx.createOscillator();
    thrustGain = ctx.createGain();
    thrustOsc.type = 'sawtooth';
    thrustOsc.frequency.value = 52;
    thrustGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    thrustOsc.connect(filter).connect(thrustGain).connect(ctx.destination);
    thrustOsc.start();
    return true;
  }

  function tone(freq, at, dur, type = 'sine', vol = 0.12) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setThrust(on) {
      if (!ctx || !thrustGain) return;
      const target = on ? 0.05 : 0;
      thrustGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    },
    scanTick(progress) {
      if (!ctx) return;
      tone(300 + progress * 500, 0, 0.07, 'sine', 0.03);
    },
    discovery(major) {
      if (!ctx) return;
      tone(523.25, 0, 0.35, 'sine', 0.11);
      tone(659.25, 0.09, 0.35, 'sine', 0.11);
      tone(major ? 1046.5 : 783.99, 0.18, 0.5, 'sine', 0.12);
    },
    alarm() {
      if (!ctx) return;
      tone(196, 0, 0.22, 'square', 0.05);
      tone(196, 0.28, 0.22, 'square', 0.05);
    },
    bump() {
      if (!ctx) return;
      tone(90, 0, 0.15, 'triangle', 0.16);
    },
  };
}
