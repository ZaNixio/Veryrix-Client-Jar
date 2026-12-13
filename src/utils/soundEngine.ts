// Lightweight Web Audio API sound synthesizer for HitSounds, Toggle clicks, and Finder notifications

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type HitSoundPreset = 'Crit' | 'Sweep' | 'Glass' | 'Pop' | 'Classic';

export function playHitSound(preset: HitSoundPreset, volume = 0.35, pitchMultiplier = 1): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  const vol = Math.max(0.02, Math.min(0.8, volume));

  if (preset === 'Crit') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(190 * pitchMultiplier, now + 0.09);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (preset === 'Glass') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(920 * pitchMultiplier, now + 0.07);
    gain.gain.setValueAtTime(vol * 0.8, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.08);
  } else if (preset === 'Pop') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(640 * pitchMultiplier, now + 0.05);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.start(now);
    osc.stop(now + 0.06);
  } else if (preset === 'Sweep') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(140 * pitchMultiplier, now + 0.12);
    gain.gain.setValueAtTime(vol * 0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.start(now);
    osc.stop(now + 0.13);
  } else {
    osc.type = 'square';
    osc.frequency.setValueAtTime(340 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(170 * pitchMultiplier, now + 0.07);
    gain.gain.setValueAtTime(vol * 0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.08);
  }
}

export function playToggleSound(enabled: boolean, volume = 0.2): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.type = 'sine';
  osc.frequency.setValueAtTime(enabled ? 540 : 400, now);
  osc.frequency.exponentialRampToValueAtTime(enabled ? 760 : 280, now + 0.055);
  gain.gain.setValueAtTime(Math.max(0.02, volume * 0.5), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  osc.start(now);
  osc.stop(now + 0.06);
}

export function playDiscoveryChime(volume = 0.25): void {
  const ctx = getCtx();
  if (!ctx) return;

  const notes = [587.33, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const start = ctx.currentTime + idx * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(Math.max(0.02, volume * 0.45), start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
    osc.start(start);
    osc.stop(start + 0.16);
  });
}
