// Tumbleyard — all sound is synthesized with WebAudio: no audio files, no network.
// The context is created lazily on the first user gesture; in screenshot mode it is
// never created, so staging stays silent and deterministic.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, cutoff) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff || 400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock,
    setMuted(value) { muted = value; },
    isMuted() { return muted; },
    click() { tone(660, 0.06, 'triangle', 0.18); },
    place() { tone(320, 0.09, 'triangle', 0.22, 180); noise(0.05, 0.1, 900); },
    thud(strength) {
      const s = strength === undefined ? 0.5 : strength;
      noise(0.12, 0.12 + s * 0.25, 300 + s * 300);
      tone(90, 0.12, 'sine', 0.15 + s * 0.2, 50);
    },
    pop() { tone(520, 0.12, 'sine', 0.25, 140); noise(0.08, 0.15, 1200); },
    boom() {
      noise(0.7, 0.5, 220);
      tone(70, 0.6, 'sine', 0.4, 28);
    },
    weld() { tone(880, 0.08, 'square', 0.12); tone(1320, 0.1, 'square', 0.1); },
    win() {
      const notes = [523, 659, 784, 1047];
      for (let i = 0; i < notes.length; i += 1) {
        setTimeout(() => tone(notes[i], 0.28, 'triangle', 0.25), i * 110);
      }
    },
  };
}
