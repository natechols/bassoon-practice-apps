// The sound of the orchestra or the piano, and of the bassoon playing with it.
import { $ } from './ui.js';
import { ctx, startVoice, endVoice } from './sound.js';
import { LEAD, SAMPLES } from '../orchestra/samples.js';

// Each section: its samples, how loud, where it sits from left (-1) to right (1), how far below the
// written notes it plays, and alt, which gives a section of its own sound when two share samples. slider is
// the id of a volume control of its own, on pages that have one. apart means that only that one counts, and
// not the volume of the orchestra.
const SECTIONS = {
  flutes: { from: 'flutes', gain: .42, pan: -.15 },
  oboes: { from: 'oboes', gain: .42, pan: -.1 },
  bassoons: { from: 'bassoons', gain: .45, pan: .1 },
  horns: { from: 'horns', gain: .5, pan: .25 },
  trumpets: { from: 'trumpets', gain: .38, pan: .3 },
  timpani: { from: 'timpani', gain: .8, pan: .1 },
  violins1: { from: 'violins', gain: 1, pan: -.5 },
  violins2: { from: 'violins', gain: .85, pan: -.2, alt: true },
  violas: { from: 'violas', gain: .8, pan: .2 },
  cellos: { from: 'cellos', gain: .85, pan: .45 },
  basses: { from: 'basses', gain: .7, pan: .55, down: 12 },
  piano: { from: 'piano', gain: 1, pan: 0 },
  harpsichord: { from: 'harpsichord', gain: .3, pan: 0, slider: 'keys' },
  harp: { from: 'harp', gain: 1, pan: -.35 },
  snare: { from: 'snare', gain: 1, pan: .05, slider: 'snare', apart: true },
};
const WINDS = ['flutes', 'oboes', 'bassoons', 'horns', 'trumpets'];
const sounds = {};                                         // sounds[instrument]: its samples, ready to play
let bus, turn = 0;

// What loadSamples needs to fetch for the given sections, and for plucked strings if there are any.
export const files = (sections, pizz) => [...new Set(sections.map(s => SECTIONS[s].from)), ...pizz ? ['pizz'] : []].map(name => ({
  url: new URL(`../orchestra/${name}.mp3`, import.meta.url),
  ready(buffer) {
    sounds[name] = SAMPLES[name].map(([kind, layer, midi, at, len]) => {
      const s = { buffer, kind, layer, midi, at };
      if (kind === 'long') loop(s, len, WINDS.includes(name));
      return s;
    });
  },
}));
// Find a loop in a held note and blend its seam. A single player needs the waves to line up there;
// a whole section doesn't, and gets a longer blend.
function loop(s, len, solo) {
  const x = s.buffer.getChannelData(0), sr = s.buffer.sampleRate, at = t => Math.round((s.at + t) * sr);
  const blend = Math.round((solo ? .12 : .5) * sr), from = at(1);
  let to = at(len - .1);
  if (solo) {
    const period = Math.ceil(sr / (440 * 2 ** ((s.midi - 69) / 12))), last = to;
    let best = -Infinity;
    for (let k = last - period; k <= last; k++) {
      let match = 0;
      for (let i = 1; i <= 2400; i++) match += x[k - i] * x[from - i];
      if (match > best) { best = match; to = k; }
    }
  }
  for (let i = 0; i < blend; i++) {
    const w = i / blend, [a, b] = solo ? [1 - w, w] : [Math.cos(w * Math.PI / 2), Math.sin(w * Math.PI / 2)];
    x[to - blend + i] = a * x[to - blend + i] + b * x[from - blend + i];
  }
  s.from = from / sr; s.to = to / sr;
}

// Every section goes to its place on the stage, with a little of the sound of a hall.
function build() {
  bus = ctx.createGain();
  const limit = new DynamicsCompressorNode(ctx, { threshold: -8, knee: 6, ratio: 8, attack: .004, release: .2 });
  const hall = new ConvolverNode(ctx, { buffer: echo() }), wet = new GainNode(ctx, { gain: .22 });
  bus.connect(limit).connect(ctx.destination); bus.connect(hall).connect(wet).connect(limit);
  const apart = ctx.createGain(); apart.connect(limit); apart.connect(hall);
  for (const s of Object.values(SECTIONS)) {
    s.out = new StereoPannerNode(ctx, { pan: s.pan }); s.volume = ctx.createGain(); s.out.connect(s.volume).connect(s.apart ? apart : bus);
  }
  orchestraVolume();
}
function echo() {
  const sr = ctx.sampleRate, buffer = ctx.createBuffer(2, 1.5 * sr, sr);
  for (const c of [0, 1]) {
    const x = buffer.getChannelData(c);
    let soft = 0;
    for (let i = Math.round(.012 * sr); i < x.length; i++) {
      const t = i / sr;
      soft += (Math.random() * 2 - 1 - soft) * (.5 * Math.exp(-2 * t) + .06);      // high notes die away first
      x[i] = soft * Math.exp(-4.6 * t);
    }
  }
  return buffer;
}
export function orchestraVolume() {
  bus?.gain.setTargetAtTime(($('orch').value / 100) ** 2 * 1.4, ctx.currentTime, .02);
  // At 80, a section with its own slider is as loud as the orchestra is at 80.
  for (const s of Object.values(SECTIONS)) if (s.slider && $(s.slider)) s.volume?.gain.setTargetAtTime(($(s.slider).value / 80) ** 2 * (s.apart ? .9 : 1), ctx.currentTime, .02);
}

const XF = .05;                                            // slurred notes crossfade
// Plays one note of a section: n is from perform in musicxml.js, sec its length, and late true
// when playing starts in the middle of it.
export function playNote(section, n, t, sec, late) {
  if (!bus) build();
  if (n.trill && !late && sec > .15) {
    // Start on the upper note and end on the main one.
    const count = Math.max(2, Math.round(sec / .085 / 2) * 2), step = sec / count;
    for (let k = 0; k < count; k++) sound(section, n, k % 2 ? n.midi : n.trill, t + k * step, step, k ? true : n.joined, k < count - 1 || n.into);
  } else if (n.prall && !late && sec > .15) {
    // The note, the one above, and back.
    const u = Math.min(.075, sec / 4);
    sound(section, n, n.midi, t, u, n.joined, true); sound(section, n, n.prall, t + u, u, true, true); sound(section, n, n.midi, t + 2 * u, sec - 2 * u, true, n.into);
  } else sound(section, n, n.midi, t, sec, n.joined && !late, n.into);
}
function sound(section, n, midi, t, sec, joined, into) {
  if (section === 'bassoon') {
    const rise = joined ? Math.min(.04, sec / 2) : .02, at = joined ? t - rise / 2 : t;
    const v = startVoice(midi, Math.max(ctx.currentTime, at), rise);
    const end = into ? t + sec - .02 : n.portato ? t + sec * .85 : n.stac ? t + Math.max(.07, sec * .5) : t + sec - .035;
    endVoice(v, Math.max(at + rise + .005, end), into ? .04 : .03);
    return;
  }
  if (section === 'timpani') { strike(n, midi, t, sec); return; }
  if (section === 'snare') { tap(n, t); return; }
  if (section === 'harp') { ring(n, midi, t, sec); return; }
  if (section === 'piano') { hammer(n, midi, t, sec); return; }
  if (section === 'harpsichord') { press(n, midi, t, sec); return; }
  if (n.pizz) { pluck(section, n, midi, t); return; }
  const s = SECTIONS[section], solo = WINDS.includes(s.from), low = midi - (s.down || 0);
  const short = !solo && !joined && !into && (n.stac || sec < .3);
  const b = pick(s, short ? 'short' : 'long', n.level > .65 ? 'f' : 'p', low);
  const rise = joined ? Math.min(XF, sec / 2) : .01, at = Math.max(ctx.currentTime, joined ? t - rise / 2 : t - LEAD);
  const loud = s.gain * n.level, v = startVoice(low, at, rise, loud, { sample: b, head: b.at + (joined ? .35 : 0), shift: 2 ** ((low - b.midi) / 12), out: s.out });
  if (n.fades && sec > .5) { v.fade = ctx.createGain(); fadeAway(v, t); }
  if (short) { const tail = Math.max(.12, Math.min(.5, sec)); endVoice(v, t + tail, .1); return; }
  const cut = into ? XF / 2 : solo ? .04 : .05, length = n.stac ? sec * .55 : sec;
  endVoice(v, Math.max(at + rise + .005, t + length - cut), into ? XF : solo ? .06 : .12);
}
// A drum stroke rings on after the note, but is damped before a long rest.
function strike(n, midi, t, sec) {
  const s = SECTIONS.timpani, b = pick(s, 'hit', n.level > .65 ? 'f' : 'p', midi), at = Math.max(ctx.currentTime, t - LEAD);
  // The quick strokes of a roll overlap, so each is softer.
  const v = startVoice(midi, at, .005, s.gain * n.level * (sec < .13 ? .5 : 1), { sample: b, head: b.at, shift: 2 ** ((midi - b.midi) / 12), out: s.out });
  endVoice(v, t + Math.min(1.6, Math.max(.35, sec)), .3);
}
// A stroke on the snare drum. The takes alternate like the two sticks.
function tap(n, t) {
  const s = SECTIONS.snare, b = pick(s, 'hit', n.level > .65 ? 'f' : 'p', n.midi);
  const v = startVoice(n.midi, Math.max(ctx.currentTime, t - LEAD), .005, s.gain * n.level, { sample: b, head: b.at, out: s.out });
  endVoice(v, t + .4, .2);
}
// A harp string rings on after the note.
function ring(n, midi, t, sec) {
  const s = SECTIONS.harp, b = pick(s, 'plucked', 'p', midi);
  const v = startVoice(midi, Math.max(ctx.currentTime, t - LEAD), .005, s.gain * n.level, { sample: b, head: b.at, shift: 2 ** ((midi - b.midi) / 12), out: s.out });
  endVoice(v, t + Math.min(2.4, Math.max(.8, sec)), .5);
}
// A piano note dies away by itself, and is damped when the key comes up, or the pedal if it is down.
function hammer(n, midi, t, sec) {
  const s = SECTIONS.piano, b = pick(s, 'struck', n.level > .6 ? 'f' : 'p', midi);
  const v = startVoice(midi, Math.max(ctx.currentTime, t - LEAD), .005, s.gain * n.level, { sample: b, head: b.at, shift: 2 ** ((midi - b.midi) / 12), out: s.out });
  endVoice(v, t + (n.ring || !n.stac ? sec : Math.min(.3, sec * .6)), n.ring ? .3 : .12);
}
// A harpsichord string dies away by itself, and is damped when the key comes up. It has one loudness.
function press(n, midi, t, sec) {
  const s = SECTIONS.harpsichord, b = pick(s, 'keys', 'f', midi), at = Math.max(ctx.currentTime, t - LEAD);
  const v = startVoice(midi, at, .005, s.gain, { sample: b, head: b.at, shift: 2 ** ((midi - b.midi) / 12), out: s.out });
  endVoice(v, Math.max(at + .01, t + Math.min(2.7, sec) - .03), .09);
}
// A plucked note rings for as long as the string does, whatever its written length.
function pluck(section, n, midi, t) {
  const s = SECTIONS[section], low = midi - (s.down || 0), b = pick({ from: 'pizz', alt: s.alt }, s.from, 'p', low);
  const v = startVoice(low, Math.max(ctx.currentTime, t - LEAD), .005, s.gain * n.level * 1.5, { sample: b, head: b.at, shift: 2 ** ((low - b.midi) / 12), out: s.out });
  endVoice(v, t + .4, .2);
}
// The rest of a forte-piano is soft.
function fadeAway(v, t) {
  v.gain.disconnect(); v.gain.connect(v.fade).connect(v.out);
  v.fade.gain.setTargetAtTime(.42, t + .15, .12);
}
// The sample nearest to a note. Players of repeated notes take turns, so that no two sound the same.
function pick(s, kind, layer, midi) {
  const all = sounds[s.from].filter(x => x.kind === kind), some = all.filter(x => x.layer === layer), list = some.length ? some : all;
  const near = [...new Set(list.map(x => x.midi))].sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi));
  // The second violins borrow the next sample along, or they would only double the first.
  const root = s.alt && near[1] !== undefined && Math.abs(near[1] - midi) <= 4 ? near[1] : near[0];
  const takes = list.filter(x => x.midi === root);
  return takes[turn++ % takes.length];
}
