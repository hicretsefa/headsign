// no audio files. a disc hitting its stopper is basically a very short burst of filtered noise,
// so we make 1 burst and play it a few hundred times at slightly different speeds

let ctx: AudioContext | null = null;
let click: AudioBuffer | null = null;
let out: GainNode | null = null;
let enabled = false;

function setup() {
  ctx = new AudioContext();
  const len = Math.floor(ctx.sampleRate * 0.014);
  click = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = click.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / len;
    d[i] = (Math.random() * 2 - 1) * (1 - t) ** 6 + Math.sin(i * 0.55) * 0.35 * (1 - t) ** 9;
  }
  out = ctx.createGain();
  out.gain.value = 0.5;
  const body = ctx.createBiquadFilter();
  body.type = "bandpass";
  body.frequency.value = 2900;
  body.Q.value = 0.7;
  const squash = ctx.createDynamicsCompressor();
  body.connect(out).connect(squash).connect(ctx.destination);
  bus = body;
}
let bus: AudioNode | null = null;

export function setSound(on: boolean) {
  enabled = on;
  if (on && !ctx) setup();
  if (on) ctx?.resume();
}

export function clatter(count: number) {
  if (!enabled || !ctx || !click || !bus) return;
  const n = Math.min(7, Math.ceil(count / 9));
  for (let i = 0; i < n; i++) {
    const s = ctx.createBufferSource();
    s.buffer = click;
    s.playbackRate.value = 0.75 + Math.random() * 0.7;
    const g = ctx.createGain();
    g.gain.value = 0.1 + Math.random() * 0.22;
    s.connect(g).connect(bus);
    s.start(ctx.currentTime + Math.random() * 0.016);
  }
}
