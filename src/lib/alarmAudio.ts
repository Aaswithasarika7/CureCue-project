/**
 * CureCue Emergency Buzzing Alarm Audio Engine (Web Audio API)
 * Generates a distinctive, repeated hospital buzzing alarm until acknowledged
 * or stopped by configured safety limit. No external audio files required.
 */

let audioCtx: AudioContext | null = null;
let alarmIntervalId: number | null = null;
let safetyTimeoutId: number | null = null;
let isPlaying = false;

function getContext(): AudioContext | null {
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

export function unlockAudioContext(): boolean {
  const ctx = getContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {
      // Browser may require a direct click gesture
    });
  }
  return ctx.state === 'running';
}

function playSingleBuzzBurst(critical: boolean) {
  const ctx = getContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  // Two-tone urgent hospital buzzer cadence (3 pulses for Critical, 2 for Warning)
  const pulses = critical ? [0, 0.22, 0.44] : [0, 0.28];
  pulses.forEach((offset, i) => {
    const osc = ctx.createOscillator();
    const oscSub = ctx.createOscillator();
    const gain = ctx.createGain();

    // Sawtooth + square blend produces an unmistakable buzzing emergency sound
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(critical ? (i % 2 === 0 ? 880 : 1046) : 680, now + offset);

    oscSub.type = 'square';
    oscSub.frequency.setValueAtTime(critical ? 440 : 340, now + offset);

    gain.gain.setValueAtTime(0.001, now + offset);
    gain.gain.linearRampToValueAtTime(critical ? 0.16 : 0.11, now + offset + 0.02);
    gain.gain.setValueAtTime(critical ? 0.16 : 0.11, now + offset + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);

    osc.connect(gain);
    oscSub.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + offset);
    oscSub.start(now + offset);
    osc.stop(now + offset + 0.19);
    oscSub.stop(now + offset + 0.19);
  });
}

export function startEmergencyAlarm(critical: boolean, maxSeconds = 120): boolean {
  stopEmergencyAlarm();
  const ctx = getContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  isPlaying = true;
  playSingleBuzzBurst(critical);
  alarmIntervalId = window.setInterval(() => {
    if (!isPlaying) return;
    playSingleBuzzBurst(critical);
  }, critical ? 1150 : 1800);

  // Configured safety limit so alarm cannot run indefinitely unattended
  safetyTimeoutId = window.setTimeout(() => {
    stopEmergencyAlarm();
  }, Math.max(15, maxSeconds) * 1000);

  return ctx.state === 'running';
}

export function stopEmergencyAlarm(): void {
  isPlaying = false;
  if (alarmIntervalId !== null) {
    window.clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
  if (safetyTimeoutId !== null) {
    window.clearTimeout(safetyTimeoutId);
    safetyTimeoutId = null;
  }
}

export function testEmergencyAlarm(): void {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().then(() => playSingleBuzzBurst(true)).catch(() => {});
  } else {
    playSingleBuzzBurst(true);
  }
}

export function isAudioUnlocked(): boolean {
  const ctx = getContext();
  return ctx !== null && ctx.state === 'running';
}
