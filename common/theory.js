// Notes, keys and scales.
export const LETTERS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11];
export const SIGNATURES = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']; // 7 flats to 7 sharps
export const SIGNS = { '-2': 'bb', '-1': 'b', 0: 'n', 1: '#', 2: '##' };
export const pretty = k => k.replace('b', '♭').replace('#', '♯');
// How a key signature alters a letter: -1, 0 or 1.
export const alterIn = (sig, letter) => sig > 0 ? +'FCGDAEB'.slice(0, sig).includes(letter) : -'BEADGCF'.slice(0, -sig).includes(letter);
export const noteName = m => pretty(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12]) + (Math.floor(m / 12) - 1);

// up: semitones above the tonic. fifths: key signature relative to the tonic's major key.
export const TYPES = {
  major:      { name: 'major', up: [0, 2, 4, 5, 7, 9, 11], fifths: 0 },
  melodic:    { name: 'melodic minor', up: [0, 2, 3, 5, 7, 9, 11], down: [0, 2, 3, 5, 7, 8, 10], fifths: -3 },
  harmonic:   { name: 'harmonic minor', up: [0, 2, 3, 5, 7, 8, 11], fifths: -3 },
  dorian:     { name: 'Dorian', up: [0, 2, 3, 5, 7, 9, 10], fifths: -2 },
  phrygian:   { name: 'Phrygian', up: [0, 1, 3, 5, 7, 8, 10], fifths: -4 },
  lydian:     { name: 'Lydian', up: [0, 2, 4, 6, 7, 9, 11], fifths: 1 },
  mixolydian: { name: 'Mixolydian', up: [0, 2, 4, 5, 7, 9, 10], fifths: -1 },
  aeolian:    { name: 'Aeolian', up: [0, 2, 3, 5, 7, 8, 10], fifths: -3 },
  locrian:    { name: 'Locrian', up: [0, 1, 3, 5, 6, 8, 10], fifths: -5 },
};
// Of the ways to spell a tonic (pc: 0 for C to 11 for B), take the one with the simplest key signature.
export function keyOf(pc, type) {
  let best;
  for (let f = -7; f <= 11; f++) {                         // tonics along the circle of fifths, C = 0
    if ((((f * 7) % 12) + 12) % 12 !== pc) continue;
    const sig = f + type.fifths, cost = Math.abs(sig) * 100 + Math.abs(f) * 2 + (f > 0);
    if (Math.abs(sig) <= 7 && (!best || cost < best.cost)) best = { sig, cost, f };
  }
  const letter = 'FCGDAEB'[(best.f + 8) % 7], alter = Math.floor((best.f + 1) / 7);
  return { letter: LETTERS.indexOf(letter), alter, sig: best.sig, name: letter + (alter ? SIGNS[alter] : '') };
}

// How far each interval above a reference pitch lies from equal temperament when it is tuned pure,
// in cents: the tuning chart of the Herzberg Daily Routine. Indexed by scale step, then semitones.
const JUST = [{ 0: 0 }, { 1: 12, 2: 4 }, { 3: 16, 4: -14 }, { 5: -2, 6: -10 }, { 6: 10, 7: 2 }, { 8: 14, 9: -16 }, { 10: -4, 11: -12 }];
// The adjustment to print under a note, { letter, midi }, against the tonic: a key from keyOf and its pitch class.
export function tuning(note, key, pc) {
  const step = (LETTERS.indexOf(note.letter) - key.letter + 7) % 7, c = JUST[step][(note.midi - pc + 120) % 12];
  return c > 0 ? '+' + c : c < 0 ? '−' + -c : '0';
}
export const tuningHint = key => `The numbers are cents to raise (+) or lower (−) each note from equal temperament, so that it is in tune with the ${pretty(key.name)} you hear.`;

// Ways to articulate a run of notes. group holds the marks for each note of a repeating group:
// ( and ) start and end a slur, and ' is a tongued, staccato note.
export const ARTICULATIONS = [
  { id: 'staccato',      name: 'All staccato',     group: ["'", "'", "'", "'"] },
  { id: 'slur3-tongue1', name: 'Slur 3, tongue 1', group: ['(', '', ')', "'"] },
  { id: 'slur2-tongue2', name: 'Slur 2, tongue 2', group: ['(', ')', "'", "'"] },
  { id: 'slur4',         name: 'Slur 4',           group: ['(', '', '', ')'] },
  { id: 'tongue1-slur2', name: 'Tongue 1, slur 2', group: ["'", '(', ')'] },
  { id: 'slur2-tongue1', name: 'Slur 2, tongue 1', group: ['(', ')', "'"] },
  { id: 'slur3',         name: 'Slur 3',           group: ['(', '', ')'] },
  { id: 'slur2',         name: 'Slur 2',           group: ['(', ')'] },
];
