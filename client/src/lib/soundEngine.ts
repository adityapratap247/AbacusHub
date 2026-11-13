
let audioContext: AudioContext | null = null;

function context() {
  audioContext ??= new AudioContext();
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}
function tone(frequency: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0) {
  const ctx = context();
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + delay;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain); gain.connect(ctx.destination);
  oscillator.start(start); oscillator.stop(start + duration + 0.02);
}
export function playBeadClack() { tone(740, 0.045, 'triangle', 0.055); tone(185, 0.055, 'sine', 0.035, 0.012); }
export function playCorrectChime() { tone(587.33, 0.19, 'sine', 0.075); tone(880, 0.24, 'sine', 0.065, 0.13); }
export function playErrorBoop() { tone(220, 0.16, 'sine', 0.045); }
