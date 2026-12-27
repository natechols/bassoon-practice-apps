// Plays a piece from score.js, with its slurs, staccatos, trills and grace notes, in step with the picture.
import { LETTERS, NATURAL, alterIn } from './theory.js';
import { $, num } from './ui.js';
import { ctx, startVoice, endVoice, silence, tick, heard } from './sound.js';
import { createTransport } from './transport.js';

const XF = .04;       // slurred notes crossfade; tongued notes leave a short gap; staccato notes stop halfway
const EPS = 1e-6;

// score and view are those of createScore. Playing works on a copy of the view, called a run, so that
// the sound can move on to the next piece slightly before the screen does. The options, all optional:
//   firstRun():    the run to start with; if not given, a copy of the view
//   countIn():     how many beats to count before starting
//   smooth():      whether to slur everything
//   next(run):     called at the end of the chosen bars. Return the run to go on with, or nothing to stop.
//   carriesOn():   whether next would go straight on, so that a slur over everything can run on too
//   showing(run):  called as the first note of each run lights up, before it does
export function createPlayer(score, view, { firstRun = () => ({ ...view }), countIn = () => 0, smooth = () => false, next = () => null, carriesOn = () => false, showing }) {
let run, shown, voice = null, drone = null, tieTo = -1;
let pos, at, nextBeat, counting, counted; // pos is the place reached, in quarter notes

// Sound one note from t to its end. A joined note takes over from the one before it;
// a note that is followed by a joined one is left sounding for that one to take over.
function sound(midi, t, end, joined, held, loud = 1) {
  joined = joined && voice;
  const rise = joined ? Math.min(XF, (end - t) / 2) : .02, at = Math.max(ctx.currentTime, joined ? t - rise / 2 : t);
  const v = startVoice(midi, at, rise, loud);
  if (joined) endVoice(voice, at, rise);
  voice = held ? v : null;
  if (!held) endVoice(v, Math.max(at + rise + .005, end - .035), .03);
}
// The keynote in the octave from low B-flat, held under the whole study.
function holdRoot(t) {
  const pc = run.piece.tonic, midi = 34 + ((pc - 34) % 12 + 12) % 12;
  sound(midi, t, t + 1, false, true); drone = voice; voice = null;
}
// The next note up in the key, for trills.
function upper(n) {
  const i = LETTERS.indexOf(n.letter) + 1, l = LETTERS[i % 7];
  return 12 * (n.octave + 1 + Math.floor(i / 7)) + NATURAL[i % 7] + alterIn(run.piece.bars[n.bar].sig, l);
}
function playNote(i, t, sec) {
  const { piece: { notes }, last } = run, n = notes[i];
  if (n.rest || $('tone').value === 'root') return;
  if (n.tied && i === tieTo) return;       // still sounding from the note before
  // A tied note lasts through the notes it is tied to, as far as the chosen bars go.
  let tail = i;
  const perQuarter = sec / n.len;
  while (notes[tail].tie && notes[tail + 1] && notes[tail + 1].bar <= last) sec += notes[++tail].len * perQuarter;
  tieTo = tail > i ? tail : -1;
  // Grace notes after this one borrow the end of it.
  const graces = [];
  for (let j = tail + 1; notes[j]?.grace; j++) graces.push(notes[j]);
  const after = notes[tail + 1 + graces.length], slurAll = smooth();
  const lastNote = !after || (after.bar > last && !(slurAll && carriesOn()));
  const held = !lastNote && !after.rest && (slurAll || after.joined);
  const small = Math.min(.09, sec / (graces.length * 2 || 1)), stop = t + sec, body = stop - graces.length * small;
  const joined = slurAll || n.joined, loud = n.accent ? 1.25 : 1;
  if (n.trill && body - t > .2) {
    const count = Math.max(3, Math.round((body - t) / .085) | 1), step = (body - t) / count;
    for (let k = 0; k < count; k++) sound(heard(k % 2 ? upper(n) : n.midi), t + k * step, t + (k + 1) * step, k ? true : joined, k < count - 1 || held || graces.length > 0);
  } else {
    const end = n.stac && !slurAll ? t + Math.max(.07, (body - t) * .5) : body;
    sound(heard(n.midi), t, end, joined, held || graces.length > 0, loud);
  }
  graces.forEach((g, k) => sound(heard(g.midi), body + k * small, body + (k + 1) * small, true, k < graces.length - 1 || held));
}

const beatSec = () => 60 / num('bpm') / run.piece.beat; // seconds for a quarter note
function step() {
  const { piece: { notes, bars, beat }, last } = run, q = beatSec(), t = tr.nextT;
  if (counting > 0) {
    tick(t, counting === counted); tr.queue.push({ t, count: counted - counting + 1 });
    counting--; tr.nextT += beat * q;
    return;
  }
  const stop = bars[last].start + bars[last].len;
  if (pos >= stop - EPS) {
    const r = next(run);
    if (!r) { tr.queue.push({ t, end: true }); return false; }
    // A new keynote takes over from the old one.
    if (drone && r.piece.tonic !== run.piece.tonic) { endVoice(drone, t, .05); drone = null; }
    seek(r); return;
  }
  if (!drone && $('tone').value === 'root') holdRoot(t);
  else if (drone && $('tone').value !== 'root') { endVoice(drone, t, .05); drone = null; }
  if (nextBeat <= pos + EPS) {
    const bar = bars.findIndex(b => pos >= b.start - EPS && pos < b.start + b.len - EPS);
    tick(t, Math.abs(pos - bars[bar].start) < EPS); nextBeat += beat;
  }
  if (at < notes.length && notes[at].at <= pos + EPS) {
    playNote(at, t, notes[at].len * q); tr.queue.push({ t, i: at, run });
    do at++; while (notes[at]?.grace);
  }
  const to = Math.min(stop, nextBeat, notes[at]?.at ?? Infinity);
  tr.nextT += (to - pos) * q; pos = to;
}
function seek(r) {
  run = r;
  const { piece: { notes, bars, beat }, from } = run, b = bars[notes[from].bar];
  at = from; pos = notes[from].at; tieTo = -1;
  nextBeat = b.start + Math.ceil((pos - b.start) / beat - EPS) * beat;
}
function begin(beats) {
  counting = counted = beats;
  score.startFollowing(); seek(firstRun()); score.follow(view.from);
}
function show(e) {
  if (e.end) { tr.stop(); return; }
  if (e.count) { $('play').textContent = `Stop (${e.count})`; return; }
  $('play').textContent = 'Stop';
  if (e.run !== shown) { shown = e.run; showing?.(shown); }
  score.light(e.i); score.follow(e.i);
}
const tr = createTransport({ lead: .16, step, show, begin: () => begin(countIn()), ended() { voice = drone = null; score.light(-1); } });

return {
  get playing() { return tr.playing; }, stop: tr.stop, toggle: tr.toggle,
  // Call after a change to the view: carries on from the new place if playing.
  moved() {
    score.shade();
    if (!tr.playing) return;
    silence(); voice = drone = null; score.light(-1);
    tr.queue = []; tr.nextT = ctx.currentTime + .12;
    begin(0); tr.schedule();
  },
};
}
