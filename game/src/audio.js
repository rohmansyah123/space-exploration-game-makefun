// Tiny WebAudio synth: every sound is generated, no audio files. Audio starts on the first
// user gesture (browsers block it before that) and M toggles mute.
export function createAudio() {
  let context = null;
  let master = null;
  let thrustNodes = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol = 0.25, lowpass = 900) {
    if (!ensure() || muted) return;
    const len = Math.floor(context.sampleRate * dur);
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.value = vol;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      return muted;
    },
    isMuted() { return muted; },
    blip() { tone(660, 0.07, 'square', 0.08); },
    scanTick() { tone(1180, 0.05, 'sine', 0.1); },
    scanDone() { tone(523, 0.12, 'sine', 0.16); tone(784, 0.16, 'sine', 0.16, null, 0.09); tone(1046, 0.22, 'sine', 0.14, null, 0.18); },
    slingshot() { tone(220, 0.35, 'sawtooth', 0.12, 880); tone(440, 0.3, 'sine', 0.1, 1320, 0.05); },
    damage() { noiseBurst(0.18, 0.3, 500); tone(90, 0.2, 'sine', 0.22, 45); },
    warp() { tone(180, 0.7, 'sine', 0.16, 1400); noiseBurst(0.5, 0.1, 2400); },
    victory() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.32, 'triangle', 0.16, null, i * 0.13));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, null, i * 0.16));
    },
    setThrust(on) {
      if (!ensure()) return;
      if (on && !thrustNodes) {
        const len = context.sampleRate;
        const buffer = context.createBuffer(1, len, context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        const gain = context.createGain();
        gain.gain.value = 0;
        gain.gain.linearRampToValueAtTime(muted ? 0 : 0.07, context.currentTime + 0.1);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        source.start();
        thrustNodes = { source, gain };
      } else if (!on && thrustNodes) {
        const { source, gain } = thrustNodes;
        gain.gain.linearRampToValueAtTime(0, context.currentTime + 0.08);
        source.stop(context.currentTime + 0.12);
        thrustNodes = null;
      }
    },
  };
}
