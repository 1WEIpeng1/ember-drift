// All sound is synthesised with WebAudio: no audio files, nothing fetched.
// The synth is created on the first user gesture (browsers block audio before that).
export function createAudio() {
  let context = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;
  // A low, slow bass pulse under the game: A minor, drifting.
  const BASS = [55, 0, 55, 0, 65.41, 0, 49, 0, 55, 0, 55, 0, 82.41, 0, 73.42, 0];

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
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
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone(720, 0.09, 'square', 0.05, 240);
    },
    explode(big) {
      noise(big ? 0.5 : 0.28, big ? 0.3 : 0.18, big ? 900 : 1400);
      tone(big ? 160 : 220, 0.3, 'sawtooth', 0.1, 40);
    },
    hit() {
      noise(0.35, 0.3, 700);
      tone(110, 0.4, 'sawtooth', 0.16, 35);
    },
    pickup() {
      tone(880, 0.08, 'sine', 0.1);
      setTimeout(() => tone(1320, 0.12, 'sine', 0.1), 60);
    },
    heart() {
      tone(523, 0.12, 'sine', 0.12);
      setTimeout(() => tone(784, 0.18, 'sine', 0.12), 90);
    },
    dash() {
      noise(0.16, 0.12, 2400);
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((freq, i) => setTimeout(() => tone(freq, 0.16, 'triangle', 0.12), i * 90));
    },
    gameOver() {
      [392, 311, 262, 196].forEach((freq, i) => setTimeout(() => tone(freq, 0.3, 'triangle', 0.12), i * 160));
    },
    startMusic() {
      if (musicTimer || muted) return;
      musicTimer = setInterval(() => {
        if (muted) return;
        const freq = BASS[musicStep % BASS.length];
        musicStep += 1;
        if (freq) tone(freq, 0.5, 'triangle', 0.05);
      }, 300);
    },
    stopMusic() {
      if (musicTimer) clearInterval(musicTimer);
      musicTimer = null;
    },
  };
}
