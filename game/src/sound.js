// Procedural WebAudio blips. No assets, no network; sound only ever starts
// after the player's first click or key, the way browsers insist.

let audioCtx = null;

export function wakeAudio() {
  if (!audioCtx && typeof window !== "undefined" && window.AudioContext) {
    audioCtx = new window.AudioContext();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}

const TONES = {
  select: [660, 0.05, "sine"],
  move: [330, 0.07, "triangle"],
  hit: [180, 0.12, "square"],
  miss: [520, 0.09, "sine"],
  death: [110, 0.45, "sawtooth"],
  heal: [880, 0.16, "sine"],
  ignite: [240, 0.25, "sawtooth"],
  turn: [440, 0.1, "triangle"],
  enemyTurn: [220, 0.14, "triangle"],
  win: [784, 0.35, "triangle"],
  lose: [98, 0.6, "sawtooth"],
};

export function playTone(kind) {
  if (!audioCtx) return;
  const spec = TONES[kind];
  if (!spec) return;
  const [freq, seconds, wave] = spec;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.6), audioCtx.currentTime + seconds);
  gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + seconds);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + seconds);
}
