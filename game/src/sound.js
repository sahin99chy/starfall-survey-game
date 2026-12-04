// Starfall Survey — procedural WebAudio.
// No audio files: every sound is a tiny oscillator envelope built at
// runtime. Mute toggles with M; the context unlocks on the first gesture.

export function createSound() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c || c.state === 'suspended') return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    // Short blip while a scan is ticking.
    scanBlip(progress) {
      tone(620 + progress * 420, 0.09, 'sine', 0.25);
    },
    // Two-note chime when a world is surveyed.
    surveyChime() {
      tone(523, 0.16, 'triangle', 0.4);
      setTimeout(() => tone(784, 0.28, 'triangle', 0.4), 110);
    },
    // Rising three-note chime for a discovery / artifact.
    discoveryChime() {
      tone(392, 0.14, 'triangle', 0.4);
      setTimeout(() => tone(523, 0.14, 'triangle', 0.4), 100);
      setTimeout(() => tone(1046, 0.34, 'sine', 0.35), 200);
    },
    // Low thud for hull damage.
    hitThud() {
      tone(110, 0.22, 'sawtooth', 0.5, 55);
    },
    // Bright tick for an ore or fuel pickup.
    pickupTick() {
      tone(880, 0.07, 'square', 0.22, 1320);
    },
    // Two-note confirm when the Kestrel launches from the title screen.
    confirmBlip() {
      tone(440, 0.08, 'triangle', 0.35);
      setTimeout(() => tone(660, 0.12, 'triangle', 0.35), 80);
    },
    // Soft hum while refuelling at HELIOS GATE.
    refuelHum() {
      tone(220, 0.12, 'sine', 0.12, 330);
    },
    // Fanfare when the survey completes.
    winFanfare() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.4), i * 130));
    },
  };
}
