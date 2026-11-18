import confetti from 'canvas-confetti';
import { useUiStore } from '@/src/stores/uiStore';

export function playSoftChime(): void {
  const muted = useUiStore.getState().soundMuted;
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.09;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  } catch {
    // Audio playback optional
  }
}

export function triggerLuxuryConfetti(): void {
  try {
    void confetti({
      particleCount: 70,
      spread: 68,
      origin: { y: 0.62 },
      colors: ['#CF3A69', '#F4D4DE', '#FFFFFF', '#E5B869'],
    });
  } catch {
    // Optional visual effect
  }
}

export function triggerSmallRoseConfetti(): void {
  try {
    void confetti({
      particleCount: 36,
      spread: 48,
      origin: { y: 0.7 },
      colors: ['#CF3A69', '#F4D4DE', '#B02652'],
    });
  } catch {
    // Optional visual effect
  }
}
