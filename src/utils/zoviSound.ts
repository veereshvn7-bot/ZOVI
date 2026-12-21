// ZOvi signature notification tune synthesized via Web Audio API.
// Works offline inside the Android APK/PWA with zero external audio files.

let audioCtx: AudioContext | null = null;
let ringTimer: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

export function unlockZoviAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

/**
 * Plays the distinctive ZOvi Tune ONCE (used for customer order confirmation
 * and individual ring cycles).
 */
export function playZoviOrderChime(withVibrate = true): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;

  // Bright, warm 5-note ZOvi melody (C5 -> E5 -> G5 -> B5 -> C6)
  const notes: { freq: number; start: number; dur: number; gain: number }[] = [
    { freq: 523.25, start: 0.0, dur: 0.18, gain: 0.2 }, // C5
    { freq: 659.25, start: 0.14, dur: 0.18, gain: 0.22 }, // E5
    { freq: 783.99, start: 0.28, dur: 0.2, gain: 0.24 }, // G5
    { freq: 987.77, start: 0.44, dur: 0.2, gain: 0.22 }, // B5
    { freq: 1046.5, start: 0.62, dur: 0.55, gain: 0.26 }, // C6 (sparkle hold)
  ];

  for (const n of notes) {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const noteGain = ctx.createGain();
    const overtoneGain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(n.freq, now + n.start);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(n.freq * 2, now + n.start);

    noteGain.gain.setValueAtTime(0.0001, now + n.start);
    noteGain.gain.exponentialRampToValueAtTime(n.gain, now + n.start + 0.02);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

    overtoneGain.gain.setValueAtTime(0.0001, now + n.start);
    overtoneGain.gain.exponentialRampToValueAtTime(n.gain * 0.25, now + n.start + 0.02);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur * 0.8);

    osc.connect(noteGain);
    overtone.connect(overtoneGain);
    noteGain.connect(ctx.destination);
    overtoneGain.connect(ctx.destination);

    osc.start(now + n.start);
    overtone.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.04);
    overtone.stop(now + n.start + n.dur + 0.04);
  }

  if (withVibrate && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([180, 90, 220]);
    } catch {
      // Ignore vibration errors on restricted devices
    }
  }
}

/**
 * Continuously rings the ZOvi Tune until stopZoviRingLoop() is called.
 * Used when a new incoming order arrives on Partner or Admin portals.
 */
export function startZoviRingLoop(intervalMs = 2400): void {
  unlockZoviAudio();
  if (ringTimer !== null) return;
  playZoviOrderChime(true);
  ringTimer = window.setInterval(() => {
    playZoviOrderChime(true);
  }, intervalMs);
}

export function stopZoviRingLoop(): void {
  if (ringTimer !== null) {
    window.clearInterval(ringTimer);
    ringTimer = null;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore vibration errors
    }
  }
}

export function isZoviRingActive(): boolean {
  return ringTimer !== null;
}
