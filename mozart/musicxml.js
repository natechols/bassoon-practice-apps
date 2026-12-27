// Reads a MusicXML score into what the page needs: bars, a part to draw with ../common/score.js,
// and the notes of each part as they are played. Places and lengths are in quarter notes.
import { LETTERS, NATURAL, alterIn } from '../common/theory.js';

const VALUES = { whole: 1, half: 2, quarter: 4, eighth: 8, '16th': 16, '32nd': 32 };
const EPS = 1e-6;
const text = (el, path) => el.querySelector(path)?.textContent;

export function readScore(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const parts = [...doc.querySelectorAll('part')].map(readPart), { bars } = parts[0];
  return { doc, parts, bars, length: bars.at(-1).start + bars.at(-1).len };
}

function readPart(part) {
  let divisions = 1, sig = 0, meter = 4, transpose = 0, start = 0;
  const bars = [], voices = {}, dynamics = [];             // voices: the notes of each voice, a chord as one note
  for (const [bar, measure] of [...part.querySelectorAll('measure')].entries()) {
    let at = start, end = start, chord;
    const altered = {}, info = { start, words: [] };       // accidentals so far in the bar
    for (const el of measure.children) {
      const span = +(text(el, 'duration') || 0) / divisions;
      if (el.tagName === 'attributes') {
        divisions = +(text(el, 'divisions') || divisions); sig = +(text(el, 'fifths') ?? sig);
        if (text(el, 'beats')) meter = text(el, 'beats') * 4 / text(el, 'beat-type');
        transpose = +(text(el, 'transpose chromatic') ?? transpose);
      } else if (el.tagName === 'direction') {
        const mark = el.querySelector('dynamics > *')?.tagName, words = text(el, 'words');
        if (mark) dynamics.push({ at, mark });
        if (words === 'cresc.') dynamics.push({ at, mark: 'cresc' });
        else if (words) info.words.push(words);
      } else if (el.tagName === 'backup') at -= span;
      else if (el.tagName === 'forward') at += span;
      else if (el.tagName === 'note') {
        const pitch = el.querySelector('pitch'), tone = pitch && readPitch(pitch), has = s => !!el.querySelector(s);
        if (tone) {
          altered[tone.letter + tone.octave] = tone.alter;
          tone.midi += transpose; tone.tied = has('tie[type=stop]'); tone.tie = has('tie[type=start]');
        }
        if (has('chord')) { chord.tones.push(tone); continue; }
        const type = text(el, 'type');
        chord = { bar, at, len: span, grace: has('grace'), value: VALUES[type] || 1, dot: has('dot'), rest: !tone, tones: tone ? [tone] : [],
          open: has('slur[type=start]'), close: has('slur[type=stop]'), stac: has('staccato'), trill: has('trill-mark'), hold: has('fermata'),
          tremolo: +(text(el, 'tremolo') || 0), beam: { begin: 1, end: 2 }[text(el, 'beam')] || 0 };
        if (chord.trill) chord.upper = above(tone, altered, sig) + transpose;
        (voices[text(el, 'voice') || 1] ??= []).push(chord);
        at += span; end = Math.max(end, at);
      }
    }
    bars.push({ ...info, len: end > start ? end - start : meter, sig });
    start += bars.at(-1).len;
  }
  return { id: part.id, bars, voices, dynamics };
}
function readPitch(el) {
  const letter = text(el, 'step'), octave = +text(el, 'octave'), alter = +(text(el, 'alter') || 0);
  return { letter, octave, alter, midi: 12 * (octave + 1) + NATURAL[LETTERS.indexOf(letter)] + alter };
}
// The next note up in the key and the bar's accidentals, for trills.
function above({ letter, octave }, altered, sig) {
  const i = LETTERS.indexOf(letter) + 1, l = LETTERS[i % 7], o = octave + Math.floor(i / 7);
  return 12 * (o + 1) + NATURAL[i % 7] + (altered[l + o] ?? alterIn(sig, l));
}

// The first voice of a part as a piece for ../common/score.js.
export function toPiece({ bars, voices }, time) {
  let slurred = false;
  const notes = voices[1].map(n => {
    const joined = slurred && !n.rest;
    if (n.close) slurred = false;
    if (n.open) slurred = true;
    return { ...n, ...n.tones[0], clef: 'bass', drawn: n.value, joined };
  });
  const shown = bars.map((b, i) => ({ start: b.start, len: b.len, sig: b.sig, text: b.words.find(w => w === 'SOLO' || w === 'TUTTI'), notes: notes.filter(n => n.bar === i) }));
  return { time, bars: shown, notes, barLen: bars[0].len, beat: 1 };
}

// The notes of a part as they sound, in order. For each: at, len and midi, and
//   level   how loud, 1 for forte
//   joined  whether it is slurred to the note before; into: to the note after
//   stac, trill (the MIDI number of its upper note) and fades, for a forte-piano that dies away
export function perform({ voices, dynamics }) {
  const out = [];
  for (const line of Object.values(voices)) {
    let slurred = false, before = [], graces = [];         // before: what the last chord sounds
    const ties = {};
    line.forEach((n, i) => {
      if (n.grace) { graces.push(n); return; }
      const loud = loudness(dynamics, n.at), was = slurred;
      if (n.close) slurred = false;
      if (n.open) slurred = true;
      if (n.rest) { before = []; graces = []; return; }
      let { at, len } = n, led = was;
      if (graces.length === 1) {
        // A single small note is an appoggiatura: it comes on the beat and takes its written length.
        const g = Math.min(4 / graces[0].value, len / 2);
        before = add(graces[0], at, g, loud, was, true, before);
        at += g; len -= g; led = true;
      } else if (graces.length) {
        // Several are a turn, squeezed in before the beat.
        const g = 4 / graces[0].value, from = at - g * graces.length;
        for (const b of before) b.len = Math.max(.1, from - b.at);
        graces.forEach((x, k) => { before = add(x, from + k * g, g, loud, k > 0 || was, true, before); });
        led = true;
      }
      graces = [];
      if (n.tremolo) {
        const count = Math.round(len * 2 ** n.tremolo);
        for (let k = 0; k < count; k++) before = add(n, at + k * len / count, len / count, loud, false, false, []);
      } else before = add(n, at, len, loud, led, slurred, before, ties);
    });
  }
  return out.sort((a, b) => a.at - b.at);

  // Adds the notes of a chord, and returns what sounds. A tied note makes the one before it longer.
  function add(n, at, len, loud, joined, into, before, ties = {}) {
    // The same note twice under a slur is played again, not held.
    const again = joined && before.length && before.every(b => n.tones.some(t => t.midi === b.midi && !t.tied));
    if (again) for (const b of before) b.into = false;
    return n.tones.map(tone => {
      const held = tone.tied && ties[tone.midi];
      delete ties[tone.midi];
      const e = held || { at, len: 0, midi: tone.midi, ...loud, joined: joined && !again, stac: n.stac, trill: n.trill && tone === n.tones[0] ? n.upper : 0 };
      e.len += len; e.into = into;
      if (!held) out.push(e);
      if (tone.tie) ties[tone.midi] = e;
      return e;
    });
  }
}
// How loud a part is at a given place.
const LEVELS = { f: 1, fp: .42, p: .42 };
function loudness(dynamics, at) {
  const i = dynamics.findLastIndex(d => d.at <= at + EPS), d = dynamics[i], next = dynamics[i + 1];
  if (!d) return { level: 1 };
  if (d.mark === 'fp' && d.at > at - EPS) return { level: 1, fades: true };
  if (d.mark !== 'cresc') return { level: LEVELS[d.mark] };
  const low = loudness(dynamics, d.at - 2 * EPS).level;
  return { level: next ? low + (LEVELS[next.mark] - low) * (at - d.at) / (next.at - d.at) : low };
}
