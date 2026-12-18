let audioContext: AudioContext | null = null;
let muted = false;

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem('abacushub_muted') === '1' || muted;
  } catch {
    return muted;
  }
}

export function setSoundMuted(next: boolean): void {
  muted = next;
  try {
    localStorage.setItem('abacushub_muted', next ? '1' : '0');
  } catch {
    // ignore storage quota errors
  }
}

function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported devices
  }
}

function context(): AudioContext | null {
  if (typeof window === 'undefined' || isSoundMuted()) return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  audioContext ??= new Ctx();
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

function tone(frequency: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0) {
  const ctx = context();
  if (!ctx) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + delay;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export function playBeadClack() {
  vibrate(12);
  tone(760, 0.04, 'triangle', 0.055);
  tone(190, 0.05, 'sine', 0.038, 0.01);
}

export function playKeypadTap() {
  vibrate(8);
  tone(520, 0.028, 'sine', 0.025);
}

export function playCorrectChime() {
  vibrate([15, 25, 15]);
  tone(587.33, 0.16, 'sine', 0.075);
  tone(880, 0.22, 'sine', 0.068, 0.11);
}

export function playStreakFanfare() {
  vibrate([20, 30, 20, 30, 40]);
  tone(523.25, 0.13, 'triangle', 0.065, 0);
  tone(659.25, 0.13, 'triangle', 0.065, 0.09);
  tone(783.99, 0.14, 'triangle', 0.065, 0.18);
  tone(1046.5, 0.28, 'sine', 0.075, 0.27);
}

export function playErrorBoop() {
  vibrate(35);
  tone(220, 0.16, 'sine', 0.045);
}

export function playFlashTick() {
  tone(920, 0.035, 'triangle', 0.035);
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  try {
    if (isSpeechSupported()) window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

/** Speak a phrase cleanly via native Web Speech API (for Hands-Free Listening Anzan) */
export function speakText(text: string, rate = 0.95): Promise<void> {
  return new Promise((resolve) => {
    if (!isSpeechSupported() || isSoundMuted()) {
      resolve();
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-IN';
      utter.rate = Math.max(0.6, Math.min(1.6, rate));
      utter.pitch = 1.02;
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    } catch {
      resolve();
    }
  });
}
