// Reads bars written the way time signatures are printed: one or more, which then repeat in order.
//   3/4 + 6/8    a bar of 3/4 and a bar of 6/8. The + can be left out, or be a comma or a |.
//   3+3+2/8      one bar with its notes in groups. (3+3+2)/8 and [3+3+2]/8 mean the same.
// Each group of eighth or sixteenth notes is one beat. Without groups they go in threes if they can, as
// in 6/8, and otherwise each is a beat. Quarter and half notes are always beats, and a group's first
// is stressed.

const NOTES = { .25: ['16', 0, 'sixteenth notes'], .5: ['8', 0, 'eighth notes'], .75: ['8', 1, 'dotted eighth notes'], 1: ['q', 0, 'quarter notes'],
  1.5: ['q', 1, 'dotted quarter notes'], 2: ['h', 0, 'half notes'], 3: ['h', 1, 'dotted half notes'], 4: ['w', 0, 'whole notes'] };
const MOST = 32;                      // bars in a pattern, and beats in a bar

// Returns { text, bars, unit, unitName }, or throws an Error with a message for the player.
//   text: the pattern, tidied up
//   bars: [{ sig, beats }], with each beat as { len, note, dots, stress }: len in quarter notes, note
//     and dots for drawing it, and stress 2 on the first beat of a bar, 1 on the first of a group, or 0
//   unit: the length of the note that the tempo counts. It is the beat where all are alike, and
//     otherwise a quarter note.
export function parsePattern(text) {
  const bars = [], one = /\s*(?:\(([\d\s+]+)\)|\[([\d\s+]+)\]|(\d+(?:\s*\+\s*\d+)*))\s*\/\s*(\d+)\s*([+|,]?)/y;
  let more = true;
  text = text.trim();
  if (!text) throw new Error('Type one or more time signatures, such as 3/4 + 6/8.');
  while (one.lastIndex < text.length) {
    const from = one.lastIndex, m = one.exec(text);
    if (!m) throw new Error(`“${text.slice(from).trim()}” isn’t a time signature. Write bars like 3/4 + 6/8, and groups like 3+3+2/8.`);
    const groups = (m[1] || m[2] || m[3]).split('+').map(s => /^\s*\d+\s*$/.test(s) ? +s : 0);
    bars.push(bar(groups, +m[4])); more = m[5] === '+' || m[5] === ',';
    if (bars.length > MOST) throw new Error(`A pattern can have up to ${MOST} bars.`);
  }
  if (more) throw new Error('There is no time signature after the last sign.');
  const lens = new Set(bars.flatMap(b => b.beats.map(x => x.len))), unit = lens.size === 1 ? [...lens][0] : 1;
  return { text: bars.map(b => b.sig).join(' + '), bars, unit, unitName: NOTES[unit][2] };
}

function bar(groups, value) {
  const sig = groups.join('+') + '/' + value, total = groups.reduce((a, b) => a + b), grouped = groups.length > 1;
  if (![2, 4, 8, 16].includes(value)) throw new Error(`The lower number in ${sig} has to be 2, 4, 8 or 16.`);
  if (groups.includes(0)) throw new Error(`Every number in ${sig} has to be 1 or more.`);
  let beats;                          // [how many notes of that value, whether a group starts here]
  if (total > 96) beats = { length: Infinity };
  else if (value < 8) beats = groups.flatMap(n => Array.from({ length: n }, (_, i) => [1, grouped && !i]));
  else if (grouped) beats = groups.map(n => [n]);
  else beats = Array(total % 3 ? total : total / 3).fill([total % 3 ? 1 : 3]);
  if (beats.length > MOST) throw new Error(`${sig} has too many beats. A bar can have up to ${MOST}.`);
  return { sig, beats: beats.map(([n, first], i) => {
    const len = n * 4 / value;
    if (!NOTES[len]) throw new Error(`A group of ${n} in ${sig} is too long for one beat. Split it into twos and threes.`);
    return { len, note: NOTES[len][0], dots: NOTES[len][1], stress: i ? +!!first : 2 };
  }) };
}
