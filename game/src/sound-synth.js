// Synthesised sound effects with WebAudio — no audio files, no network.
// Everything is a few oscillators and a noise buffer: soft footsteps, a
// brass-key chime, gem sparkle, the gate's deep unlock, a warden's thud,
// the flare's whoosh and a small win arpeggio. Starts on first user gesture.

export function createSound() {
  let ctx = null;
  let master = null;
  let muted = false;
  let lastStepAt = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, seconds, { type = 'sine', gain = 0.18, slideTo = null, delay = 0 } = {}) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise(seconds, { gain = 0.12, from = 1200, to = 300 } = {}) {
    if (!ctx || muted) return;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + seconds);
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(master);
    source.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    play(event) {
      if (!ctx || muted) return;
      switch (event) {
        case 'step': {
          const now = performance.now();
          if (now - lastStepAt < 140) return;
          lastStepAt = now;
          noise(0.05, { gain: 0.03, from: 500, to: 220 });
          break;
        }
        case 'key':
          tone(1318, 0.14, { type: 'triangle', gain: 0.16 });
          tone(1760, 0.2, { type: 'triangle', gain: 0.16, delay: 0.09 });
          break;
        case 'gem':
          tone(2093, 0.12, { type: 'sine', gain: 0.12 });
          tone(2637, 0.16, { type: 'sine', gain: 0.1, delay: 0.05 });
          break;
        case 'oil':
          tone(660, 0.16, { type: 'triangle', gain: 0.14, slideTo: 990 });
          break;
        case 'unlock':
          tone(196, 0.5, { type: 'triangle', gain: 0.22 });
          tone(294, 0.5, { type: 'triangle', gain: 0.18, delay: 0.12 });
          tone(392, 0.7, { type: 'triangle', gain: 0.18, delay: 0.24 });
          break;
        case 'hurt':
          tone(160, 0.3, { type: 'sawtooth', gain: 0.16, slideTo: 70 });
          noise(0.2, { gain: 0.1, from: 700, to: 150 });
          break;
        case 'flare':
          noise(0.45, { gain: 0.16, from: 2400, to: 500 });
          break;
        case 'chalk':
          noise(0.08, { gain: 0.06, from: 3000, to: 1800 });
          break;
        case 'win':
          [523, 659, 784, 1046].forEach((freq, i) =>
            tone(freq, 0.34, { type: 'triangle', gain: 0.16, delay: i * 0.13 }));
          break;
        case 'lose':
          [392, 330, 262, 196].forEach((freq, i) =>
            tone(freq, 0.4, { type: 'triangle', gain: 0.15, delay: i * 0.16 }));
          break;
        default:
          break;
      }
    },
  };
}
