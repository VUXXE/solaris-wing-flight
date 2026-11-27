// Procedural Web Audio engine sound, wind rush, stall buzzer, ring chimes, touchdown chirp, and crash rumble.

export function createSoundEngine() {
  let ctx = null;
  let muted = false;
  let masterGain = null;
  let engineOsc = null;
  let propOsc = null;
  let engineGain = null;
  let windGain = null;
  let windFilter = null;
  let started = false;

  function unlock() {
    if (started) {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.35;
      masterGain.connect(ctx.destination);

      // Turboprop low hum + prop blade pulse
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.16;
      engineGain.connect(masterGain);

      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 72;

      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 260;

      propOsc = ctx.createOscillator();
      propOsc.type = 'triangle';
      propOsc.frequency.value = 46;

      engineOsc.connect(engFilter);
      propOsc.connect(engFilter);
      engFilter.connect(engineGain);

      engineOsc.start();
      propOsc.start();

      // Filtered white noise for slipstream wind rush
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 0.8;

      windGain = ctx.createGain();
      windGain.gain.value = 0.04;

      noiseSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);
      noiseSrc.start();

      started = true;
    } catch {
      started = false;
    }
  }

  function playTone(freq, dur, type = 'sine', vol = 0.25, slideTo = null) {
    if (!started || !ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function update(ac, active) {
    if (!started || !ctx) return;
    const now = ctx.currentTime;
    if (!active || ac.crashed) {
      engineGain.gain.setTargetAtTime(0.02, now, 0.12);
      windGain.gain.setTargetAtTime(0.02, now, 0.12);
      return;
    }
    const fuelOn = ac.fuel > 0.01 ? 1 : 0.15;
    const baseHz = 54 + ac.throttle * 76;
    engineOsc.frequency.setTargetAtTime(baseHz, now, 0.08);
    propOsc.frequency.setTargetAtTime(baseHz * 0.62, now, 0.08);
    engineGain.gain.setTargetAtTime((0.08 + ac.throttle * 0.16) * fuelOn, now, 0.1);

    const speedRatio = Math.min(1.3, ac.airspeedKts / 140);
    windFilter.frequency.setTargetAtTime(280 + speedRatio * 750, now, 0.1);
    windGain.gain.setTargetAtTime(0.02 + speedRatio * 0.14, now, 0.1);
  }

  function handleEvent(ev) {
    if (!started || muted) return;
    if (ev.type === 'ring_passed') {
      playTone(587.3, 0.16, 'triangle', 0.26, 880);
      setTimeout(() => playTone(880, 0.22, 'sine', 0.22), 70);
    } else if (ev.type === 'cargo_dropped') {
      playTone(190, 0.18, 'triangle', 0.28, 95);
    } else if (ev.type === 'cargo_landed') {
      playTone(ev.hit ? 660 : 210, 0.24, 'triangle', 0.24, ev.hit ? 990 : 140);
    } else if (ev.type === 'touchdown') {
      playTone(145, 0.14, 'sawtooth', 0.2, 70);
    } else if (ev.type === 'stall_warn') {
      playTone(390, 0.14, 'square', 0.16);
    } else if (ev.type === 'flaps' || ev.type === 'gear') {
      playTone(260, 0.2, 'sine', 0.12, 340);
    } else if (ev.type === 'mission_complete') {
      playTone(523.25, 0.18, 'triangle', 0.25);
      setTimeout(() => playTone(659.25, 0.18, 'triangle', 0.25), 110);
      setTimeout(() => playTone(783.99, 0.35, 'triangle', 0.28), 220);
    } else if (ev.type === 'crash') {
      playTone(95, 0.65, 'sawtooth', 0.45, 32);
    }
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, ctx.currentTime, 0.04);
    }
    return muted;
  }

  return {
    get muted() { return muted; },
    unlock,
    update,
    handleEvent,
    toggleMute,
  };
}
