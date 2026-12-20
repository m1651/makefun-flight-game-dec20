// Synthesised engine, wind and chimes — no audio files, everything is
// generated with WebAudio after the pilot's first click or key press.

export function createAudio() {
  let context = null;
  let engineOscillator = null;
  let engineGain = null;
  let windGain = null;

  function ensureStarted() {
    if (context) {
      if (context.state === "suspended") context.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    context = new AudioCtor();

    engineOscillator = context.createOscillator();
    engineOscillator.type = "sawtooth";
    const engineFilter = context.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = context.createGain();
    engineGain.gain.value = 0;
    engineOscillator.connect(engineFilter).connect(engineGain).connect(context.destination);
    engineOscillator.start();

    const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    const wind = context.createBufferSource();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    const windFilter = context.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    windGain = context.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(context.destination);
    wind.start();
    return true;
  }

  function chime(frequency, seconds = 0.22, volume = 0.12) {
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + seconds);
  }

  return {
    unlock() { ensureStarted(); },
    update(state) {
      if (!context) return;
      const audible = !state.muted && state.mode !== "crashed";
      engineOscillator.frequency.setTargetAtTime(52 + state.throttle * 96, context.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(audible ? 0.018 + state.throttle * 0.05 : 0, context.currentTime, 0.1);
      windGain.gain.setTargetAtTime(audible ? Math.min(0.075, state.speed / 1600) : 0, context.currentTime, 0.15);
    },
    ring() { chime(880, 0.28, 0.14); setTimeout(() => chime(1318, 0.34, 0.11), 90); },
    thud() { chime(74, 0.5, 0.22); },
    click() { chime(660, 0.09, 0.07); },
  };
}
