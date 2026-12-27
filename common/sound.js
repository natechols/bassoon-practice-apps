// The bassoon and the metronome. Volumes and reference pitch come from the page's vol, click and a4 controls.
// The samples are straight tones tuned to equal temperament at A=440, one per semitone.
import { $, num } from './ui.js';

const FIRST_SAMPLE = 22, LAST_SAMPLE = 89;                 // an octave either side of low B-flat to high F
const HEAD = 0.08;                                         // start this far in, past the sample's attack
const files = {}, buffers = {}, live = new Set();
let bus, clickBus;
export let ctx;
const rate = () => num('a4') / 440;
const curve = up => Float32Array.from({ length: 33 }, (_, i) => Math.sin((up ? i : 32 - i) / 32 * Math.PI / 2));
const IN = curve(true), OUT = curve(false);

// Fetch every sample, showing progress on the play button, and enable it at the end.
export async function loadSamples() {
  const total = LAST_SAMPLE - FIRST_SAMPLE + 1;
  let done = 0;
  try {
    await Promise.all(Array.from({ length: total }, async (_, i) => {
      const r = await fetch(new URL(`../straight/${FIRST_SAMPLE + i}.mp3`, import.meta.url));
      if (!r.ok) throw new Error('sample ' + (FIRST_SAMPLE + i));
      files[FIRST_SAMPLE + i] = await r.arrayBuffer();
      $('play').textContent = `Loading ${Math.round(++done / total * 100)}%`;
    }));
    $('play').disabled = false; $('play').textContent = 'Start';
  } catch {
    $('play').textContent = 'No sound'; $('msg').textContent = 'The bassoon sounds could not load. Reload the page to try again.';
  }
}
// Browsers only allow this after a click or a key press.
export async function startAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    bus = ctx.createGain(); clickBus = ctx.createGain();
    bus.connect(ctx.destination); clickBus.connect(ctx.destination);
    levels();
  }
  const resumed = ctx.resume();
  await Promise.all(Object.keys(files).map(async m => { buffers[m] ??= looped(await ctx.decodeAudioData(files[m].slice(0)), +m); }));
  await resumed;
}
// Find a loop of whole vibrations inside the steady tone and blend its seam, so that a
// note can last as long as it needs to.
function looped(buffer, midi) {
  const sr = buffer.sampleRate, x = buffer.getChannelData(0), period = sr / (440 * 2 ** ((midi - 69) / 12));
  const from = Math.round(.25 * sr), room = buffer.length - .12 * sr - from;
  let best = { off: 1 };
  for (let n = Math.floor(room / period); n * period > room * .7; n--) {
    const off = Math.abs(n * period - Math.round(n * period));
    if (off < best.off) best = { off, len: Math.round(n * period) };
  }
  const to = from + best.len, blend = Math.round(.12 * sr);
  for (let i = 0; i < blend; i++) {
    const w = i / blend;
    x[to - blend + i] = (1 - w) * x[to - blend + i] + w * x[from - blend + i];
  }
  return { buffer, from: from / sr, to: to / sr };
}
function levels() {
  if (!ctx) return;
  bus.gain.setTargetAtTime(($('vol').value / 100) ** 2 * 3, ctx.currentTime, .02);
  clickBus.gain.setTargetAtTime(($('click').value / 100) ** 2, ctx.currentTime, .02);
}
// Call when a control changes, to retune or rebalance what is sounding.
export function soundChanged(f) {
  if (f === 'a4') for (const v of live) v.src.playbackRate.setTargetAtTime(rate(), ctx.currentTime, .02);
  if (f === 'vol' || f === 'click') levels();
}

// Start a note at time t, rising over `rise` seconds. It sounds until endVoice. With no fresh
// attack, a note that starts while the last one fades makes a slur.
export function startVoice(midi, t, rise, loud = 1) {
  const src = ctx.createBufferSource(), gain = ctx.createGain(), b = buffers[midi];
  src.buffer = b.buffer; src.loop = true; src.loopStart = b.from; src.loopEnd = b.to; src.playbackRate.value = rate();
  gain.gain.value = 0; gain.gain.setValueCurveAtTime(loud === 1 ? IN : IN.map(v => v * loud), t, rise);
  src.connect(gain).connect(bus); src.start(t, HEAD);
  const v = { src, gain, midi, loud };
  live.add(v); src.onended = () => live.delete(v);
  return v;
}
export function endVoice(v, t, fade) {
  v.gain.gain.setValueCurveAtTime(v.loud === 1 ? OUT : OUT.map(x => x * v.loud), t, fade); v.src.stop(t + fade + .01);
}
export function silence() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const v of live) {
    v.gain.gain.cancelScheduledValues(0);
    v.gain.gain.setTargetAtTime(0, t, .02);
    try { v.src.stop(t + .12); } catch {}
  }
}
export function tick(t, strong) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = strong ? 1760 : 1175;
  g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
  o.connect(g).connect(clickBus); o.start(t); o.stop(t + .06);
}
// Which pitch to sound for a written one, following the page's tone control.
export const heard = m => ({ below: m - 12, above: m + 12 }[$('tone').value] || m);
