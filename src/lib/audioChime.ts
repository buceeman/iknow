let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/**
 * Unlocks AudioContext on a direct user gesture (e.g. clicking Indítás)
 * so later phase transition chimes play reliably even in background tabs.
 */
export function unlockAudio(): void {
  try {
    getAudioContext();
  } catch {
    // Ignore audio initialization errors silently
  }
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain = 0.08,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(frequency, ctx.currentTime + startOffsetSec);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffsetSec);
  gain.gain.exponentialRampToValueAtTime(peakGain, ctx.currentTime + startOffsetSec + 0.025);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startOffsetSec + durationSec,
  );

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(ctx.currentTime + startOffsetSec);
  osc.stop(ctx.currentTime + startOffsetSec + durationSec + 0.02);
}

/**
 * Gentle two-note chime played on PQRST phase transitions (20% -> 50% -> 30%).
 */
export function playPhaseChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playTone(ctx, 523.25, 0, 0.28, 0.07); // C5
    playTone(ctx, 659.25, 0.16, 0.36, 0.07); // E5
  } catch {
    // Ignore playback errors silently
  }
}

/**
 * Warm ascending triad played when a Focus or Break session completes (00:00).
 */
export function playCompleteChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playTone(ctx, 523.25, 0, 0.3, 0.08); // C5
    playTone(ctx, 659.25, 0.18, 0.3, 0.08); // E5
    playTone(ctx, 783.99, 0.36, 0.55, 0.09); // G5
  } catch {
    // Ignore playback errors silently
  }
}
