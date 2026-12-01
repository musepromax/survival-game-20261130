// All sound is synthesised with WebAudio — no audio files, no network.
// Each effect is a short oscillator or noise burst; the context is created on
// the first user gesture so browsers never complain.
export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** Prime the context from a user gesture (also resumes a suspended one). */
  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(now);
  }

  return {
    unlock,
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    chop() {
      noise(0.08, 0.25, 900);
      tone(180, 0.08, 'triangle', 0.12, 90);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.16);
      setTimeout(() => tone(880, 0.12, 'sine', 0.14), 60);
    },
    build() {
      noise(0.15, 0.2, 600);
      tone(220, 0.18, 'triangle', 0.14, 330);
    },
    eat() {
      tone(420, 0.1, 'sine', 0.14, 300);
      setTimeout(() => tone(520, 0.1, 'sine', 0.12), 90);
    },
    swing() {
      noise(0.09, 0.18, 2400);
    },
    hurt() {
      tone(140, 0.25, 'sawtooth', 0.2, 70);
    },
    wolfDie() {
      tone(300, 0.4, 'sawtooth', 0.14, 60);
    },
    howl() {
      tone(520, 1.1, 'sine', 0.07, 780);
      setTimeout(() => tone(780, 0.9, 'sine', 0.05, 520), 350);
    },
    dawn() {
      tone(392, 0.3, 'sine', 0.12);
      setTimeout(() => tone(523, 0.3, 'sine', 0.12), 180);
      setTimeout(() => tone(659, 0.45, 'sine', 0.12), 360);
    },
    gameOver() {
      tone(330, 0.4, 'triangle', 0.16, 220);
      setTimeout(() => tone(220, 0.7, 'triangle', 0.16, 110), 300);
    },
  };
}
