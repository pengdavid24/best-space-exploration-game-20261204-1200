// Driftlight's sound: tiny WebAudio bleeps made in code — a jump hum, a scan ping,
// a bright chime when a find lands. Nothing loads; the first key or click wakes audio.

let ctx = null;
let master = null;

/** Create the audio graph on first use (browsers require a gesture first). */
function ensureAudio() {
  if (ctx) return true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

/** One soft tone with a gentle envelope. */
function tone(freq, dur, type = 'sine', gain = 1, slideTo = null, delay = 0) {
  if (!ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function soundSelect() { tone(660, 0.07, 'triangle', 0.5); }
export function soundJump() { tone(140, 0.7, 'sawtooth', 0.35, 520); tone(70, 0.7, 'sine', 0.6, 260); }
export function soundArrive() { tone(392, 0.16, 'sine', 0.6); tone(587, 0.22, 'sine', 0.6, null, 0.1); }
export function soundScan() { tone(880, 0.35, 'sine', 0.45, 1320); tone(1760, 0.2, 'sine', 0.25, null, 0.18); }
export function soundFind() { tone(784, 0.14, 'triangle', 0.7); tone(988, 0.16, 'triangle', 0.7, null, 0.09); tone(1319, 0.3, 'triangle', 0.7, null, 0.18); }
export function soundSample() { tone(587, 0.12, 'triangle', 0.55); tone(880, 0.18, 'triangle', 0.5, null, 0.07); }
export function soundWarn() { tone(196, 0.3, 'square', 0.3); tone(185, 0.34, 'square', 0.3, null, 0.14); }
export function soundDock() { tone(330, 0.14, 'sine', 0.5); tone(440, 0.2, 'sine', 0.5, null, 0.1); }
export function soundWin() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.65, null, i * 0.13)); }
export function soundLose() { tone(330, 0.5, 'sine', 0.55, 165); tone(220, 0.7, 'sine', 0.45, 110, 0.2); }
