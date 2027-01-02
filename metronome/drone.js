// The drone: one held note, either a pure tone or an instrument of the orchestra.
// The page's a4 control tunes it, through sound.js, and its dronevol control sets how loud it is.
import { $ } from '../common/ui.js';
import { ctx, startVoice, endVoice } from '../common/sound.js';
import { SAMPLES } from '../orchestra/samples.js';

// Each sound and the notes it can play. Only instruments that can hold a note are here. low and high go
// a little way past the recorded notes. line: one player, whose waves have to line up where the sound loops.
export const SOUNDS = {
  tone: { name: 'Pure tone', low: 24, high: 95 },
  flutes: { name: 'Flute', low: 59, high: 95, line: true },
  oboes: { name: 'Oboe', low: 58, high: 88, line: true },
  bassoons: { name: 'Bassoon', low: 34, high: 74, line: true },
  horns: { name: 'Horn', low: 46, high: 65, line: true },
  trumpets: { name: 'Trumpet', low: 52, high: 84, line: true },
  violins: { name: 'Violins', low: 55, high: 88 },
  violas: { name: 'Violas', low: 48, high: 78 },
  cellos: { name: 'Cellos', low: 36, high: 69 },
  basses: { name: 'Double bass', low: 28, high: 58, line: true },
};
const loading = {};                   // the sound files asked for so far
let out, voice, turn = 0;

// Fetch the file of an instrument, once. It can be decoded only when there is sound, after a click.
export function load(sound) {
  if (sound === 'tone') return;
  loading[sound] ??= fetch(new URL(`../orchestra/${sound}.mp3`, import.meta.url)).then(r => {
    if (!r.ok) throw new Error(sound);
    return r.arrayBuffer();
  });
  loading[sound].catch(() => { delete loading[sound]; }); // so that it can be tried again
  return loading[sound];
}
const ready = {};
async function samples(sound) {
  if (sound === 'tone') return ready.tone ??= [tone()];
  const data = await load(sound);
  return ready[sound] ??= cut(sound, await ctx.decodeAudioData(data.slice(0)));
}
// A second of A, which is a whole number of vibrations and so loops without a seam.
function tone() {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), x = buffer.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = .2 * Math.sin(2 * Math.PI * 440 * i / ctx.sampleRate);
  return { buffer, midi: 69, at: 0, from: 0, to: 1 };
}
// The held notes of an instrument, the soft ones if there is a choice, as in common/orchestra.js.
function cut(sound, buffer) {
  const held = SAMPLES[sound].filter(([kind]) => kind === 'long'), soft = held.filter(([, layer]) => layer === 'p');
  return (soft.length ? soft : held).map(([, , midi, at, len]) => loop({ buffer, midi, at }, len, SOUNDS[sound].line));
}
// Find a loop and blend its seam.
function loop(s, len, line) {
  const x = s.buffer.getChannelData(0), sr = s.buffer.sampleRate, place = t => Math.round((s.at + t) * sr);
  const blend = Math.round((line ? .12 : .5) * sr), from = place(1), last = place(len - .1);
  let to = last;
  if (line) {
    let best = -Infinity;
    for (let k = last - Math.ceil(sr / (440 * 2 ** ((s.midi - 69) / 12))); k <= last; k++) {
      let match = 0;
      for (let i = 1; i <= 2400; i++) match += x[k - i] * x[from - i];
      if (match > best) { best = match; to = k; }
    }
  }
  for (let i = 0; i < blend; i++) {
    const w = i / blend, [a, b] = line ? [1 - w, w] : [Math.cos(w * Math.PI / 2), Math.sin(w * Math.PI / 2)];
    x[to - blend + i] = a * x[to - blend + i] + b * x[from - blend + i];
  }
  return { ...s, from: from / sr, to: to / sr };
}

// Hold a note until the next call or endDrone, taking over smoothly from one before it. An instrument
// that is still loading comes in when it is there.
export async function startDrone(sound, midi) {
  const mine = ++turn, list = await samples(sound);
  if (mine !== turn) return;
  if (!out) { out = ctx.createGain(); out.connect(ctx.destination); droneVolume(); }
  fade();
  const s = list.reduce((a, b) => Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a), t = ctx.currentTime + .01;
  voice = startVoice(midi, t, .08, 1, { sample: s, head: s.at, shift: 2 ** ((midi - s.midi) / 12), out });
  voice.until = t + .09;              // it can't fade before it has risen
}
function fade() {
  if (voice) endVoice(voice, Math.max(ctx.currentTime, voice.until), .08);
  voice = null;
}
export function endDrone() { turn++; fade(); }
// Call when everything has been silenced.
export function forgetDrone() { turn++; voice = null; }
export function droneVolume() { out?.gain.setTargetAtTime(($('dronevol').value / 100) ** 2 * 2, ctx.currentTime, .02); }
