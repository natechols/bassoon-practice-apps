// Norman Herzberg's scale routine: a scale over the whole range of the bassoon, played as a loop in
// eight articulations. Each articulation starts one step higher than the last. The loop runs up
// to a top note, down to a bottom note and back up to the start without repeating either, and the
// top note is chosen so that the starting note comes back on the beat.
import { LETTERS, NATURAL, TYPES, keyOf } from '../common/theory.js';

export const LOWEST = 34;                                  // low B-flat
// group: the marks on each note of a beat, in the format of ../common/score.js.
// bottom: the lowest note of the loop, in steps above the lowest note of the scale.
export const PATTERNS = [
  { name: 'All staccato',      bottom: 0, group: ["'", "'", "'", "'"] },
  { name: 'Slur 3, tongue 1',  bottom: 1, group: ['(', '', ')', "'"] },
  { name: 'Slur 2, tongue 2',  bottom: 0, group: ['(', ')', "'", "'"] },
  { name: 'Slur 4',            bottom: 1, group: ['(', '', '', ')'] },
  { name: 'Tongue 1, slur 2',  bottom: 1, group: ["'", '(', ')'] },
  { name: 'Slur 2, tongue 1',  bottom: 2, group: ['(', ')', "'"] },
  { name: 'Slur 3',            bottom: 0, group: ['(', '', ')'] },
  { name: 'Slur 2',            bottom: 0, group: ['(', ')'] },
];
const VALUE = { 4: '16', 3: '8', 2: '8' };                 // the note value for each size of group

// Steps are counted from the tonic in the octave from low C, so they can be negative.
const deg = n => ((n % 7) + 7) % 7;
function noteAt(key, tonic, shape, n) {
  const i = key.letter + n, octaves = Math.floor(n / 7), letter = LETTERS[deg(i)];
  const midi = tonic + shape[deg(n)] + 12 * octaves;
  const octave = Math.round((tonic - key.alter - NATURAL[key.letter]) / 12) - 1 + Math.floor(i / 7);
  const alter = midi - 12 * (octave + 1) - NATURAL[deg(i)];
  return { midi, step: n, name: letter + ({ '-2': 'bb', '-1': 'b', 1: '#', 2: '##' }[alter] || '') + octave };
}

// The notes of one loop, for a tonic pitch class, a scale type, a pattern number from 0 and the highest note to use.
export function loop(pc, typeName, number, highest) {
  const type = TYPES[typeName], key = keyOf(pc, type), tonic = 24 + pc, { group, bottom: offset } = PATTERNS[number];
  const up = type.up, down = type.down || up, at = (n, shape) => noteAt(key, tonic, shape, n);
  let lowest = -14;
  while (Math.min(at(lowest, up).midi, at(lowest, down).midi) < LOWEST) lowest++;
  const bottom = lowest + offset, start = lowest + number;
  let top = start + 1;
  while (at(top + 1, up).midi <= highest) top++;
  while (2 * (top - bottom) % group.length) top--;
  // Melodic minor is raised going up and lowered coming down. A turn on the 6th or 7th step keeps
  // the form it arrived in until it has left them, so that no augmented second appears.
  const zone = n => deg(n) >= 5 && Math.floor(n / 7);
  const rising = n => at(n, zone(n) !== false && zone(n) === zone(bottom) ? down : up);
  const falling = n => at(n, zone(n) !== false && zone(n) === zone(top) ? up : down);
  const notes = [];
  for (let n = start; n <= top; n++) notes.push(rising(n));
  for (let n = top - 1; n >= bottom; n--) notes.push(falling(n));
  for (let n = bottom + 1; n < start; n++) notes.push(rising(n));
  if (start === bottom) notes.pop();                       // the loop comes back to its first note
  return { key, tonic, notes, top: rising(top), bottom: falling(bottom), start: notes[0] };
}

// The loop as a piece of music in 2/4, between repeat signs if wanted, then the starting note to finish.
export function piece(pc, typeName, number, highest, repeated) {
  const l = loop(pc, typeName, number, highest), { group } = PATTERNS[number], size = group.length;
  const words = l.notes.map((n, i) => {
    const k = i % size;
    return `${n.name}/${VALUE[size]}${size === 3 ? '~' : ''}${k ? '' : '['}${k === size - 1 ? ']' : ''}${group[k]}`;
  });
  const bars = [];
  while (words.length) bars.push(words.splice(0, size * 2));
  // Bassoon parts move to tenor clef when they climb: here, in bars that go above G4.
  const clefs = bars.map((b, i) => l.notes.slice(i * size * 2, (i + 1) * size * 2).some(n => n.midi > 67) ? 'tenor' : 'bass');
  const text = bars.map((b, i) => `${repeated && !i ? 'repeat ' : ''}${repeated && i === bars.length - 1 ? 'again ' : ''}${clefs[i]} ${b.join(' ')}`);
  text.push(`bass ${l.start.name}/4 r/4`);
  return { ...l, music: text.join(' | '), sig: l.key.sig, time: '2/4', tonic: pc, threes: 1.5 };
}

// How far each interval above the reference pitch lies from equal temperament when it is tuned
// pure, in cents: the tuning chart of the Herzberg routine. Indexed by scale step, then semitones.
const JUST = [{ 0: 0 }, { 1: 12, 2: 4 }, { 3: 16, 4: -14 }, { 5: -2, 6: -10 }, { 6: 10, 7: 2 }, { 8: 14, 9: -16 }, { 10: -4, 11: -12 }];
export function cents(note, key, pc) {
  const step = deg(LETTERS.indexOf(note.letter) - key.letter), semitones = (note.midi - pc + 120) % 12;
  return JUST[step][semitones];
}
export const centsText = c => c > 0 ? '+' + c : c < 0 ? '−' + -c : '0';
